import modal

app = modal.App("varick-ap-agent")

model_volume = modal.Volume.from_name("varick-model-weights", create_if_missing=True)

image = (
    modal.Image.debian_slim(python_version="3.11")
    .pip_install_from_requirements("modal/requirements.txt")
)

BASE_MODEL = "meta-llama/Meta-Llama-3-8B-Instruct"
ADAPTER_PATH = "/model-weights/lora-adapter"
