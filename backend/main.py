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
from fastapi.staticfiles import StaticFiles
from fastapi import Query
import xml.etree.ElementTree as ET
from fastapi import FastAPI, UploadFile, File, HTTPException, Form, Query
from pathlib import Path
import sqlite3
from pydantic import BaseModel


DATASET_ROOT = Path(r"D:\DentalAI_Dataset\Dataset")

XRAY_DIR = DATASET_ROOT / "x-ray" / "images"
XRAY_XML_DIR = DATASET_ROOT / "x-ray" / "xmls"

COLORED_DIR = DATASET_ROOT / "colored" / "images"
COLORED_XML_DIR = DATASET_ROOT / "colored" / "xmls"


app = FastAPI(title="DentalAI")

DB_PATH = Path(__file__).resolve().parent / "dentalai.db"


def init_db():
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS patients (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                age TEXT,
                gender TEXT,
                phone TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)


init_db()


class Patient(BaseModel):
    id: str
    name: str
    age: str
    gender: str
    phone: str


@app.get("/patients")
def get_patients():
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT * FROM patients ORDER BY created_at DESC"
        ).fetchall()

    return [dict(row) for row in rows]


@app.post("/patients")
def add_patient(patient: Patient):
    try:
        with sqlite3.connect(DB_PATH) as conn:
            conn.execute(
                """
                INSERT INTO patients (id, name, age, gender, phone)
                VALUES (?, ?, ?, ?, ?)
                """,
                (patient.id, patient.name, patient.age,
                 patient.gender, patient.phone)
            )

        return {"message": "Patient saved successfully"}

    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=409,
            detail="Patient ID already exists"
        )


@app.put("/patients/{patient_id}")
def update_patient(patient_id: str, patient: Patient):
    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.execute(
            """
            UPDATE patients
            SET name = ?, age = ?, gender = ?, phone = ?
            WHERE id = ?
            """,
            (patient.name, patient.age, patient.gender,
             patient.phone, patient_id)
        )

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Patient not found"
            )

    return {"message": "Patient updated successfully"}


@app.delete("/patients/{patient_id}")
def delete_patient(patient_id: str):
    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.execute(
            "DELETE FROM patients WHERE id = ?",
            (patient_id,)
        )

        if cursor.rowcount == 0:
            raise HTTPException(
                status_code=404,
                detail="Patient not found"
            )

    return {"message": "Patient deleted successfully"}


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

app.mount(
    "/dataset-files",
    StaticFiles(directory=str(DATASET_ROOT)),
    name="dataset-files"
)


MODEL_PATH = Path(r"D:\DentalAI_Runs\dentalai_finetune_15\weights\best.pt")


if not MODEL_PATH.is_file():
    raise FileNotFoundError(f"YOLO model not found: {MODEL_PATH}")

model = YOLO(str(MODEL_PATH))

def calculate_image_quality(image):
    image = image.resize((224, 224))
    gray = np.asarray(image.convert("L"), dtype=np.float32)

    gx = np.diff(gray, axis=1)
    gy = np.diff(gray, axis=0)

    sharpness = (
        np.mean(gx ** 2) + np.mean(gy ** 2)
    ) / 2

    contrast = np.std(gray)

    sharpness_score = sharpness / (sharpness + 100)
    contrast_score = min(contrast / 64, 1.0)

    quality = (
        0.6 * sharpness_score +
        0.4 * contrast_score
    )

    return float(quality)


def adaptive_fusion(xray_image, hsi_image):
    xray_quality = calculate_image_quality(xray_image)
    hsi_quality = calculate_image_quality(hsi_image)

    total_quality = xray_quality + hsi_quality

    if total_quality == 0:
        xray_weight = 0.5
        hsi_weight = 0.5
    else:
        xray_weight = xray_quality / total_quality
        hsi_weight = hsi_quality / total_quality

    xray_array = np.asarray(
        xray_image.resize((224, 224)),
        dtype=np.float32
    ) / 255.0

    hsi_array = np.asarray(
        hsi_image.resize((224, 224)),
        dtype=np.float32
    ) / 255.0

    fused_array = (
        xray_weight * xray_array +
        hsi_weight * hsi_array
    )

    fused_array = np.clip(
        fused_array * 255, 0, 255
    ).astype(np.uint8)

    return {
        "xray_quality": round(xray_quality, 4),
        "hsi_quality": round(hsi_quality, 4),
        "xray_weight": round(xray_weight, 4),
        "hsi_weight": round(hsi_weight, 4),
        "fusion_method": "Quality-guided weighted image fusion",
        "status": "Completed",
        "fused_image": fused_array
    }


@app.get("/")
def home():
    return {
        "message": "Welcome to DentalAI",
        "status": "Backend is running",
        "model": "YOLO11n loaded"
    }
def get_image_files(folder):
    if not folder.exists():
        return []

    extensions = {".jpg", ".jpeg", ".png"}

    return sorted(
        file for file in folder.iterdir()
        if file.is_file() and file.suffix.lower() in extensions
    )


def get_annotations(xml_folder, image_name):
    xml_path = xml_folder / f"{Path(image_name).stem}.xml"

    if not xml_path.exists():
        return []

    try:
        root = ET.parse(xml_path).getroot()
        annotations = []

        for obj in root.findall("object"):
            name = obj.findtext("name", default="Unknown")
            box = obj.find("bndbox")
            bbox = None

            if box is not None:
                bbox = {
                    "xmin": box.findtext("xmin"),
                    "ymin": box.findtext("ymin"),
                    "xmax": box.findtext("xmax"),
                    "ymax": box.findtext("ymax")
                }

            annotations.append({
                "class_name": name,
                "bounding_box": bbox
            })

        return annotations

    except (ET.ParseError, OSError):
        return []


@app.get("/dataset/summary")
def dataset_summary():
    xray_images = get_image_files(XRAY_DIR)
    colored_images = get_image_files(COLORED_DIR)

    return {
        "dataset": "DentalAI Dataset",
        "xray_count": len(xray_images),
        "colored_count": len(colored_images),
        "total_images": len(xray_images) + len(colored_images),
        "categories": ["cavity", "pockets"]
    }


@app.get("/dataset/images")
def dataset_images(
    category: str = Query("xray"),
    search: str = Query(""),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0)
):
    if category == "xray":
        image_dir = XRAY_DIR
        xml_dir = XRAY_XML_DIR

    elif category == "colored":
        image_dir = COLORED_DIR
        xml_dir = COLORED_XML_DIR

    else:
        raise HTTPException(
            status_code=400,
            detail="Category must be xray or colored"
        )

    if not image_dir.exists():
        raise HTTPException(
            status_code=404,
            detail=f"Dataset folder not found: {image_dir}"
        )

    files = get_image_files(image_dir)

    if search.strip():
        files = [
            file for file in files
            if search.lower() in file.name.lower()
        ]

    total = len(files)
    selected_files = files[offset:offset + limit]
    results = []

    for file in selected_files:
        annotations = get_annotations(xml_dir, file.name)

        results.append({
            "filename": file.name,
            "image_url": (
                "/dataset-files/"
                + file.relative_to(DATASET_ROOT).as_posix()
            ),
            "annotation_count": len(annotations),
            "annotations": annotations
        })

    return {
        "category": category,
        "total": total,
        "limit": limit,
        "offset": offset,
        "images": results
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
    if not patient_id.strip():
        raise HTTPException(
            status_code=400,
            detail="Patient ID is required"
        )

    if not tooth_number.strip():
        raise HTTPException(
            status_code=400,
            detail="Please select a tooth number"
        )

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
        fusion_result = await run_in_threadpool(
            adaptive_fusion,
            xray_image,
            hsi_image
        )

        fused_image = Image.fromarray(
            fusion_result["fused_image"]
        )

        fusion_buffer = BytesIO()

        fused_image.save(
            fusion_buffer,
            format="JPEG",
            quality=85
        )

        fused_base64 = base64.b64encode(
            fusion_buffer.getvalue()
        ).decode("utf-8")

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Adaptive Fusion failed: {str(e)}"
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
    if detections:
        explanation_summary = (
            f"The YOLO model identified {len(detections)} "
            "potential abnormal region(s)."
        )
    else:
        explanation_summary = (
            "The model did not identify any objects "
            "above the confidence threshold of 0.25. "
            "This does not confirm that the tooth is healthy."
        )

    explainability = {
        "status": "Completed",
        "method": "YOLO bounding-box visualization",
        "summary": explanation_summary,
        "confidence_threshold": 0.25,
        "detected_regions": [
            {
                "class_name": item["class_name"],
                "confidence": item["confidence"],
                "bounding_box": item["bbox_xyxy"]
            }
            for item in detections
        ],
        "visualization":
            "Bounding boxes and confidence scores from YOLO predictions."
    }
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
                "explainability": explainability,

        "hsi_analysis": {
            "status": "Preprocessing only",
            "message": "True hyperspectral band analysis is not implemented yet."
        },

        "adaptive_fusion": {
            "status": fusion_result["status"],
            "method": fusion_result["fusion_method"],
            "xray_quality": fusion_result["xray_quality"],
            "hsi_quality": fusion_result["hsi_quality"],
            "xray_weight": fusion_result["xray_weight"],
            "hsi_weight": fusion_result["hsi_weight"],
            "fused_image_data_url":
                "data:image/jpeg;base64," + fused_base64
        },


        
"analysis_status": (
    "Experimental X-ray detection and "
    "quality-guided image fusion completed."
)

    }
