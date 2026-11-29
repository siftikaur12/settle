"""Generates the sample upload files in public/samples (run: python3 scripts/make_samples.py)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.pdfgen import canvas

OUT = Path(__file__).resolve().parent.parent / "public" / "samples"
OUT.mkdir(parents=True, exist_ok=True)


def dividend_pdf():
    c = canvas.Canvas(str(OUT / "Computershare_Dividend_Statement.pdf"), pagesize=A4)
    w, h = A4
    c.setFillColor(HexColor("#d71920"))
    c.rect(0, h - 70, w, 70, fill=1, stroke=0)
    c.setFillColor(HexColor("#ffffff"))
    c.setFont("Helvetica-Bold", 20)
    c.drawString(40, h - 45, "Computershare Investor Services PLC")
    c.setFillColor(HexColor("#111827"))
    y = h - 120
    rows = [
        ("Helvetica-Bold", 16, "Albion Utilities plc - Final Dividend 2026"),
        ("Helvetica", 11, ""),
        ("Helvetica", 11, "Mrs Margaret Hale"),
        ("Helvetica", 11, "14 Larkfield Close, Solihull, B91 3QT"),
        ("Helvetica", 11, ""),
        ("Helvetica", 11, "Shareholder Reference Number: C0012345678"),
        ("Helvetica", 11, "Record date: 15 August 2026"),
        ("Helvetica", 11, "Payment date: 22 September 2026"),
        ("Helvetica", 11, ""),
        ("Helvetica-Bold", 12, "Shares held at record date: 1,250 ordinary shares"),
        ("Helvetica", 11, "Dividend rate: 6.10p per share"),
        ("Helvetica-Bold", 12, "Net dividend paid: £76.25"),
        ("Helvetica", 11, ""),
        ("Helvetica", 9, "Paid by direct credit to the nominated bank account. Keep this statement for tax purposes."),
        ("Helvetica", 9, "Computershare Investor Services PLC, The Pavilions, Bridgwater Road, Bristol BS99 6ZZ."),
    ]
    for font, size, text in rows:
        c.setFont(font, size)
        c.drawString(40, y, text)
        y -= size + 10
    c.showPage()
    c.save()


def bill_jpg():
    W, H = 1240, 1500
    img = Image.new("RGB", (W, H), "white")
    d = ImageDraw.Draw(img)
    sans = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
    bold = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    d.rectangle([0, 0, W, 150], fill=(0, 94, 184))
    d.text((60, 45), "British Gas", font=ImageFont.truetype(bold, 64), fill="white")
    y = 210
    rows = [
        (bold, 52, "Final Bill"),
        (sans, 34, ""),
        (sans, 34, "Mrs M Hale"),
        (sans, 34, "14 Larkfield Close, Solihull, B91 3QT"),
        (sans, 34, ""),
        (sans, 34, "Account number: 850422917731"),
        (sans, 34, "Bill date: 2 October 2026"),
        (sans, 34, "Period: 1 Sep 2026 to 14 Sep 2026"),
        (sans, 34, ""),
        (sans, 38, "Gas: £63.10"),
        (sans, 38, "Electricity: £85.52"),
        (sans, 34, ""),
        (bold, 46, "Total amount due: £148.62"),
        (sans, 34, ""),
        (sans, 28, "Your account has been closed following the account holder's death."),
        (sans, 28, "Please pay from the estate. Sorry for your loss."),
        (sans, 28, "British Gas Services Limited, Millstream, Maidenhead Road, Windsor SL4 5GD"),
    ]
    for f, size, text in rows:
        d.text((60, y), text, font=ImageFont.truetype(f, size), fill=(17, 24, 39))
        y += size + 28
    img = img.rotate(-0.8, expand=False, fillcolor="white")
    img.save(OUT / "British_Gas_Final_Bill.jpg", quality=88)


dividend_pdf()
bill_jpg()
print("written to", OUT)
