import pytesseract
import fitz  # PyMuPDF
from PIL import Image
import io

pdf_path = "C:/Users/Mahima/Downloads/exampaper.pdf"

full_text = ""
doc = fitz.open(pdf_path)

for page in doc:
    # First try direct text extraction
    text = page.get_text()

    # If no text found, page is likely scanned — use OCR
    if not text.strip():
        print(f"Page {page.number} appears scanned, using OCR...")
        # Convert page to image
        pix = page.get_pixmap(dpi=300)
        img_bytes = pix.tobytes("png")
        image = Image.open(io.BytesIO(img_bytes))
        text = pytesseract.image_to_string(image)

    full_text += text + "\n"
    print(full_text.strip())

doc.close()


