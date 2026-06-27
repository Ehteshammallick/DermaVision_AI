# ─────────────────────────────────────────────────────────────
#  DermaVision AI  –  Python ML Server  (Flask)
#  Runs on http://localhost:5000
#  The Node.js backend proxies image requests to this server.
# ─────────────────────────────────────────────────────────────
from flask import Flask, request, jsonify
from flask_cors import CORS
from PIL import Image
import io
from model import predict

app = Flask(__name__)
CORS(app)   # allow cross-origin requests from Node backend

@app.route("/predict", methods=["POST"])
def predict_route():
    if "image" not in request.files:
        return jsonify({"error": "No image uploaded"}), 400

    file  = request.files["image"]
    image = Image.open(io.BytesIO(file.read())).convert("RGB")

    try:
        result = predict(image)
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ML server running"})

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
