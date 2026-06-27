import torch
import timm
import numpy as np
from PIL import Image
from torchvision import transforms
import torch.nn.functional as F

# ── Load checkpoint ───────────────────────────────────────────────
checkpoint  = torch.load("swin_checkpoint.pt", map_location="cpu", weights_only=False)
NUM_CLASSES = checkpoint["num_classes"]
CLASS_NAMES = checkpoint["class_names"]
IMG_SIZE    = checkpoint["img_size"]

# ── Load Swin model ───────────────────────────────────────────────
model = timm.create_model("swin_tiny_patch4_window7_224",
                           pretrained=False, num_classes=NUM_CLASSES)
model.load_state_dict(checkpoint["model_state_dict"])
model.eval()

print(f"[OK] Model loaded | Classes: {CLASS_NAMES}")

# ── 8 TTA transforms ──────────────────────────────────────────────
MEAN = [0.485, 0.456, 0.406]
STD  = [0.229, 0.224, 0.225]

tta_tfs = [
    transforms.Compose([transforms.Resize((IMG_SIZE, IMG_SIZE)),
                        transforms.ToTensor(),
                        transforms.Normalize(MEAN, STD)]),
    transforms.Compose([transforms.Resize((IMG_SIZE, IMG_SIZE)),
                        transforms.RandomHorizontalFlip(p=1.0),
                        transforms.ToTensor(),
                        transforms.Normalize(MEAN, STD)]),
    transforms.Compose([transforms.Resize((IMG_SIZE, IMG_SIZE)),
                        transforms.RandomVerticalFlip(p=1.0),
                        transforms.ToTensor(),
                        transforms.Normalize(MEAN, STD)]),
    transforms.Compose([transforms.Resize((IMG_SIZE, IMG_SIZE)),
                        transforms.RandomRotation((90, 90)),
                        transforms.ToTensor(),
                        transforms.Normalize(MEAN, STD)]),
    transforms.Compose([transforms.Resize((IMG_SIZE, IMG_SIZE)),
                        transforms.RandomRotation((180, 180)),
                        transforms.ToTensor(),
                        transforms.Normalize(MEAN, STD)]),
    transforms.Compose([transforms.Resize((IMG_SIZE, IMG_SIZE)),
                        transforms.RandomRotation((270, 270)),
                        transforms.ToTensor(),
                        transforms.Normalize(MEAN, STD)]),
    transforms.Compose([transforms.CenterCrop(int(IMG_SIZE * 0.85)),
                        transforms.Resize((IMG_SIZE, IMG_SIZE)),
                        transforms.ToTensor(),
                        transforms.Normalize(MEAN, STD)]),
    transforms.Compose([transforms.Resize((int(IMG_SIZE * 1.15), int(IMG_SIZE * 1.15))),
                        transforms.CenterCrop(IMG_SIZE),
                        transforms.ToTensor(),
                        transforms.Normalize(MEAN, STD)]),
]

# ── Predict function ──────────────────────────────────────────────
def predict(image: Image.Image):
    probs = torch.zeros(NUM_CLASSES)
    with torch.no_grad():
        for tf in tta_tfs:
            t     = tf(image).unsqueeze(0)
            out   = model(t)
            probs += F.softmax(out, dim=1).squeeze()
    probs  /= len(tta_tfs)
    probs   = probs.numpy()
    top_idx = int(np.argmax(probs))

    return {
        "predicted_class" : CLASS_NAMES[top_idx],
        "confidence"      : round(float(probs[top_idx]) * 100, 2),
        "all_probs"       : {
            CLASS_NAMES[i]: round(float(probs[i]) * 100, 2)
            for i in range(NUM_CLASSES)
        }
    }