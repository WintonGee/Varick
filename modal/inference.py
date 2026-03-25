import json
import modal

# --- Shared config (inlined — Modal uploads single files, can't resolve sibling imports) ---
app = modal.App("varick-ap-agent")
model_volume = modal.Volume.from_name("varick-model-weights", create_if_missing=True)
image = (
    modal.Image.debian_slim(python_version="3.11")
    .pip_install("torch>=2.1.0", "transformers>=4.40.0", "peft>=0.10.0", "bitsandbytes>=0.43.0", "accelerate>=0.29.0", "fastapi")
)
BASE_MODEL = "meta-llama/Meta-Llama-3-8B-Instruct"
ADAPTER_PATH = "/model-weights/lora-adapter"

@app.cls(
    gpu="A10G",
    image=image,
    volumes={"/model-weights": model_volume},
    secrets=[modal.Secret.from_name("huggingface")],
    min_containers=1,
)
class Classifier:
    @modal.enter()
    def load(self):
        import torch
        from transformers import AutoTokenizer, AutoModelForCausalLM, BitsAndBytesConfig
        from peft import PeftModel
        import os

        bnb_config = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_compute_dtype=torch.float16,
        )

        self.tokenizer = AutoTokenizer.from_pretrained(
            BASE_MODEL, token=os.environ["HF_TOKEN"]
        )

        base = AutoModelForCausalLM.from_pretrained(
            BASE_MODEL,
            quantization_config=bnb_config,
            device_map="auto",
            token=os.environ["HF_TOKEN"],
        )

        import os.path
        if os.path.exists(ADAPTER_PATH):
            self.model = PeftModel.from_pretrained(base, ADAPTER_PATH)
        else:
            self.model = base  # Use base model before first fine-tune

        self.model.eval()

        self.VALID_GL = {
            "1300", "1310", "1320", "1500", "2100", "2110",
            "5000", "5010", "5020", "5030", "5040", "5050",
            "5060", "5070", "5080", "5090", "5100", "5110",
        }

    @modal.fastapi_endpoint(method="POST")
    def classify(self, request: dict) -> dict:
        import torch

        prompt = self._build_prompt(request)
        inputs = self.tokenizer(prompt, return_tensors="pt").to(self.model.device)

        with torch.no_grad():
            output = self.model.generate(
                **inputs,
                max_new_tokens=64,
                do_sample=False,
                pad_token_id=self.tokenizer.eos_token_id,
            )

        generated = self.tokenizer.decode(
            output[0][inputs["input_ids"].shape[1]:], skip_special_tokens=True
        ).strip()

        return self._parse_output(generated)

    def _build_prompt(self, req: dict) -> str:
        parts = [
            f"Description: {req['description']}",
            f"Amount: ${req['amount']:,.2f}",
        ]
        if req.get("unit_cost"):
            parts.append(f"Unit cost: ${req['unit_cost']:,.2f}")
        if req.get("service_period_start") and req.get("service_period_end"):
            parts.append(f"Service period: {req['service_period_start']} to {req['service_period_end']}")
        parts.append(f"Department: {req.get('department', 'Unknown')}")

        return (
            "<|begin_of_text|><|start_header_id|>system<|end_header_id|>\n"
            "You are an AP automation agent. Classify the invoice line item to the correct GL account and treatment.\n"
            "Respond ONLY with valid JSON: {\"gl_account\": \"XXXX\", \"treatment\": \"expense|prepaid|capitalize|accrual\", \"confidence\": 0.0-1.0}\n"
            "<|eot_id|><|start_header_id|>user<|end_header_id|>\n"
            + "\n".join(parts)
            + "\n<|eot_id|><|start_header_id|>assistant<|end_header_id|>\n"
        )

    def _parse_output(self, text: str) -> dict:
        try:
            start = text.index("{")
            end = text.rindex("}") + 1
            result = json.loads(text[start:end])
            if result.get("gl_account") not in self.VALID_GL:
                raise ValueError("Invalid GL account")
            return result
        except Exception:
            return {"gl_account": "5000", "treatment": "expense", "confidence": 0.0}
