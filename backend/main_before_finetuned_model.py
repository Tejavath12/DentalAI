from fastapi import FastAPI, UploadFile, File, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps, UnidentifiedImageError
from io import BytesIO
from pathlib import Path
from starlette.concurrency import run_in_threadpool
from preprocessing import preprocess_image
from ultralytics import YOLO
import numpy as np
import base64

app = FastAPI(title="DentalAI")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MODEL_PATH = Path(
    r"D:\DentalAI_Runs\dentalai_baseline_10-2\weights\best.pt"
)

if not MODEL_PATH.is_file():
    raise FileNotFoundError(f"YOLO model not found: {MODEL_PATH}")

model = YOLO(str(MODEL_PATH))

@app.get("/")
def home():
    return {
        "message": "Welcome to DentalAI",
        "status": "Backend is running",
        "model": "YOLO11n loaded"
    }


@app.post("/upload-xray")
async def upload_xray(file: UploadFile = File(...)):
    if file.content_type not in ["image/jpeg", "image/png"]:
        raise HTTPException(
            status_code=400,
            detail="Please upload a JPG or PNG image"
        )

    contents = await file.read()

    try:
        image = Image.open(BytesIO(contents))
        image.verify()
        image = Image.open(BytesIO(contents))

    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=400,
            detail="Invalid image file"
        )

    return {
        "message": "Image uploaded successfully",
        "filename": file.filename,
        "format": image.format,
        "width": image.width,
        "height": image.height
    }


@app.post("/analyze")
async def analyze_images(
    patient_id: str = Form(...),
    tooth_number: str = Form(...),
    xray: UploadFile = File(...),
    hsi: UploadFile = File(...)
):
    allowed_types = ["image/jpeg", "image/png"]

    if xray.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="X-ray must be a JPG or PNG image"
        )

    if hsi.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="HSI must be a JPG or PNG image"
        )

    xray_contents = await xray.read()
    hsi_contents = await hsi.read()

    try:
        xray_raw = Image.open(BytesIO(xray_contents))
        xray_raw.verify()

        xray_image = ImageOps.exif_transpose(
            Image.open(BytesIO(xray_contents))
        )
        xray_format = xray_image.format
        xray_image = xray_image.convert("RGB")

        hsi_raw = Image.open(BytesIO(hsi_contents))
        hsi_raw.verify()

        hsi_image = ImageOps.exif_transpose(
            Image.open(BytesIO(hsi_contents))
        )
        hsi_format = hsi_image.format
        hsi_image = hsi_image.convert("RGB")

    except (UnidentifiedImageError, OSError):
        raise HTTPException(
            status_code=400,
            detail="Invalid X-ray or HSI image"
        )

    try:
        xray_processed = preprocess_image(
            xray_contents, "xray"
        )

        hsi_processed = preprocess_image(
            hsi_contents, "hsi"
        )

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

    try:
        predictions = await run_in_threadpool(
            model.predict,
            source=xray_image,
            imgsz=320,
            device="cpu",
            conf=0.25,
            verbose=False
        )

        prediction = predictions[0]
        detections = []

        if prediction.boxes is not None:
            for box in prediction.boxes:
                class_id = int(box.cls[0].item())
                confidence = float(box.conf[0].item())
                coordinates = box.xyxy[0].tolist()

                detections.append({
                    "class_id": class_id,
                    "class_name": model.names[class_id],
                    "confidence": round(confidence, 4),
                    "bbox_xyxy": [
                        round(float(value), 2)
                        for value in coordinates
                    ]
                })

        annotated_array = prediction.plot()
        annotated_rgb = annotated_array[:, :, ::-1]

        annotated_image = Image.fromarray(annotated_rgb)
        image_buffer = BytesIO()

        annotated_image.save(
            image_buffer,
            format="JPEG",
            quality=85
        )

        annotated_base64 = base64.b64encode(
            image_buffer.getvalue()
        ).decode("utf-8")

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"YOLO inference failed: {str(e)}"
        )

    pair_id = f"{patient_id}_tooth_{tooth_number}"

    return {
        "message": "X-ray detection completed",

        "pair": {
            "patient_id": patient_id,
            "tooth_number": tooth_number,
            "pair_id": pair_id,
            "status": "Paired"
        },

        "xray": {
            "filename": xray.filename,
            "format": xray_format,
            "width": xray_image.width,
            "height": xray_image.height
        },

        "hsi": {
            "filename": hsi.filename,
            "format": hsi_format,
            "width": hsi_image.width,
            "height": hsi_image.height
        },

        "preprocessing": {
            "status": "Completed",
            "xray_shape": list(xray_processed.shape),
            "hsi_shape": list(hsi_processed.shape),
            "normalization": "0 to 1"
        },

        "analysis": {
            "model": "YOLO11n",
            "status": "Experimental detection completed",
            "confidence_threshold": 0.25,
            "detection_count": len(detections),
            "detections": detections,
            "annotated_xray_data_url":
                "data:image/jpeg;base64," + annotated_base64
        },

        "hsi_analysis": {
            "status": "Preprocessing only",
            "message": "True hyperspectral band analysis is not implemented yet."
        },

        "analysis_status": (
            "Experimental X-ray detection completed. "
            "Multimodal fusion is not implemented."
        )
    }
