import modal
from common import app, model_volume, image, BASE_MODEL, ADAPTER_PATH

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
    from transformers import AutoTokenizer, AutoModelForCausalLM, BitsAndBytesConfig, TrainingArguments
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

    # Load training data (mounted from local modal/training_data.jsonl via modal.Mount)
    data_path = Path("/training_data.jsonl")
    examples = [json.loads(l) for l in data_path.read_text().strip().splitlines()]

    class GLDataset(Dataset):
        def __init__(self, examples, tokenizer, max_len=256):
            self.data = []
            for ex in examples:
                inp = ex["input"]
                out = ex["output"]
                prompt = (
                    f"Description: {inp['description']}\nAmount: ${inp['amount']:,.2f}\n"
                    f"Output: {json.dumps(out)}"
                )
                tokens = tokenizer(prompt, truncation=True, max_length=max_len, padding="max_length", return_tensors="pt")
                self.data.append({k: v.squeeze() for k, v in tokens.items()})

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
            outputs = model(input_ids=input_ids, attention_mask=attention_mask, labels=input_ids)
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
