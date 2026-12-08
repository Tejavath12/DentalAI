from fastapi import FastAPI, UploadFile, File, HTTPException, Form
from PIL import Image, UnidentifiedImageError
from io import BytesIO
from fastapi.middleware.cors import CORSMiddleware
from preprocessing import preprocess_image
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

@app.get("/")
def home():
    return {
        "message": "Welcome to DentalAI",
        "status": "Backend is running"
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
   
    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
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
        xray_image = Image.open(BytesIO(xray_contents))
        xray_image.verify()
        xray_image = Image.open(BytesIO(xray_contents))

        hsi_image = Image.open(BytesIO(hsi_contents))
        hsi_image.verify()
        hsi_image = Image.open(BytesIO(hsi_contents))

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
    pair_id = f"{patient_id}_tooth_{tooth_number}"

    return {
        "message": "Same-tooth multimodal input received successfully",

        "pair": {
            "patient_id": patient_id,
            "tooth_number": tooth_number,
            "pair_id": pair_id,
            "status": "Paired"
        },

        "xray": {
            "filename": xray.filename,
            "format": xray_image.format,
            "width": xray_image.width,
            "height": xray_image.height
        },

        "hsi": {
            "filename": hsi.filename,
            "format": hsi_image.format,
            "width": hsi_image.width,
            "height": hsi_image.height
        },


        "preprocessing": {
            "status": "Completed",
            "xray_shape": list(xray_processed.shape),
            "hsi_shape": list(hsi_processed.shape),
            "normalization": "0 to 1"
        },

        "analysis_status": "Ready for AI pipeline"
    }