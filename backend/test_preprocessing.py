
from PIL import Image
from io import BytesIO
from preprocessing import preprocess_image

# Create a sample X-ray image
sample = Image.new("RGB", (500, 400), color="white")

buffer = BytesIO()
sample.save(buffer, format="PNG")

image_bytes = buffer.getvalue()

# Test preprocessing
result = preprocess_image(image_bytes, "xray")

print("Output shape:", result.shape)
print("Minimum value:", result.min())
print("Maximum value:", result.max())
print("Data type:", result.dtype)
