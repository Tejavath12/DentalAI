
from PIL import Image, ImageOps, UnidentifiedImageError
from io import BytesIO
import numpy as np


def preprocess_image(image_bytes, image_type, target_size=(224, 224)):

    try:
        image = Image.open(BytesIO(image_bytes))
        image = ImageOps.exif_transpose(image)

        if image_type == "xray":
            image = image.convert("L")
            image = image.resize(target_size)
            image = np.array(image)

            # Convert grayscale to 3 channels
            image = np.stack([image] * 3, axis=-1)

        elif image_type == "hsi":
            image = image.convert("RGB")
            image = image.resize(target_size)
            image = np.array(image)

        else:
            raise ValueError("Image type must be xray or hsi")

        # Normalize pixel values between 0 and 1
        image = image.astype(np.float32) / 255.0

        return image

    except (UnidentifiedImageError, OSError):
        raise ValueError("Invalid image file")

