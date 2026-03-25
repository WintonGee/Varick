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

@app.function(
    gpu="A10G",
    image=image,
    volumes={"/model-weights": model_volume},
    mounts=[modal.Mount.from_local_file("modal/training_data.jsonl", remote_path="/training_data.jsonl")],
    secrets=[modal.Secret.from_name("huggingface")],
    timeout=3600,
)
def fine_tune():
    import json
    import os
    import torch
    from pathlib import Path
    from transformers import AutoTokenizer, AutoModelForCausalLM, BitsAndBytesConfig
    from peft import LoraConfig, get_peft_model, TaskType
    from torch.utils.data import Dataset, DataLoader

    print("Loading base model...")
    bnb_config = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_compute_dtype=torch.float16)
    tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL, token=os.environ["HF_TOKEN"])
    tokenizer.pad_token = tokenizer.eos_token
    model = AutoModelForCausalLM.from_pretrained(
        BASE_MODEL, quantization_config=bnb_config, device_map="auto", token=os.environ["HF_TOKEN"]
    )

    lora_config = LoraConfig(
        task_type=TaskType.CAUSAL_LM,
        r=16,
        lora_alpha=32,
        target_modules=["q_proj", "v_proj"],
        lora_dropout=0.05,
        bias="none",
    )
    model = get_peft_model(model, lora_config)
    model.print_trainable_parameters()

    data_path = Path("/training_data.jsonl")
    examples = [json.loads(l) for l in data_path.read_text().strip().splitlines()]

    SYSTEM_MSG = (
        "You are an AP automation agent. Classify the invoice line item to the correct GL account and treatment.\n"
        'Respond ONLY with valid JSON: {"gl_account": "XXXX", "treatment": "expense|prepaid|capitalize|accrual", "confidence": 0.0-1.0}'
    )

    class GLDataset(Dataset):
        def __init__(self, examples, tokenizer, max_len=256):
            self.data = []
            for ex in examples:
                inp = ex["input"]
                out = ex["output"]
                user_parts = [f"Description: {inp['description']}", f"Amount: ${inp['amount']:,.2f}"]
                if inp.get("unit_cost"):
                    user_parts.append(f"Unit cost: ${inp['unit_cost']:,.2f}")
                if inp.get("service_period_start") and inp.get("service_period_end"):
                    user_parts.append(f"Service period: {inp['service_period_start']} to {inp['service_period_end']}")
                if inp.get("department"):
                    user_parts.append(f"Department: {inp['department']}")
                assistant_output = json.dumps(out)
                prompt_prefix = (
                    "<|begin_of_text|><|start_header_id|>system<|end_header_id|>\n"
                    + SYSTEM_MSG
                    + "\n<|eot_id|><|start_header_id|>user<|end_header_id|>\n"
                    + "\n".join(user_parts)
                    + "\n<|eot_id|><|start_header_id|>assistant<|end_header_id|>\n"
                )
                full_prompt = prompt_prefix + assistant_output + "<|eot_id|>"
                tokens = tokenizer(full_prompt, truncation=True, max_length=max_len, padding="max_length", return_tensors="pt")
                input_ids = tokens["input_ids"].squeeze()
                attention_mask = tokens["attention_mask"].squeeze()
                prefix_ids = tokenizer(prompt_prefix, add_special_tokens=False)["input_ids"]
                labels = input_ids.clone()
                labels[:len(prefix_ids)] = -100
                self.data.append({"input_ids": input_ids, "attention_mask": attention_mask, "labels": labels})

        def __len__(self): return len(self.data)
        def __getitem__(self, i): return self.data[i]

    dataset = GLDataset(examples, tokenizer)
    loader = DataLoader(dataset, batch_size=4, shuffle=True)

    optimizer = torch.optim.AdamW(model.parameters(), lr=2e-4)
    model.train()

    for epoch in range(3):
        total_loss = 0
        for batch in loader:
            optimizer.zero_grad()
            input_ids = batch["input_ids"].to(model.device)
            attention_mask = batch["attention_mask"].to(model.device)
            labels = batch["labels"].to(model.device)
            outputs = model(input_ids=input_ids, attention_mask=attention_mask, labels=labels)
            outputs.loss.backward()
            optimizer.step()
            total_loss += outputs.loss.item()
        print(f"Epoch {epoch + 1} loss: {total_loss / len(loader):.4f}")

    print(f"Saving LoRA adapter to {ADAPTER_PATH}...")
    model.save_pretrained(ADAPTER_PATH)
    model_volume.commit()
    print("Fine-tuning complete.")

@app.local_entrypoint()
def main():
    fine_tune.remote()
