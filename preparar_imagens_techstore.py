from pathlib import Path
from urllib.request import Request, urlopen
from io import BytesIO
from PIL import Image, ImageDraw, ImageFont

BASE = Path("prisma/seed-assets")

USUARIOS = [
    ("lucas", "LA", "#2563EB"),
    ("mariana", "MC", "#DB2777"),
    ("pedro", "PO", "#059669"),
    ("beatriz", "BS", "#9333EA"),
    ("rafael", "RM", "#EA580C"),
    ("juliana", "JR", "#0891B2"),
    ("gabriel", "GM", "#4F46E5"),
    ("camila", "CF", "#E11D48"),
    ("matheus", "MR", "#475569"),
    ("isabela", "IL", "#0D9488")
]

LOJAS = [
    (
        "mercado-central", "Mercado Central", "MC",
        "#166534", "#FFFFFF",
        "Qualidade para o seu dia a dia"
    ),
    (
        "essencia-beauty", "Essência Beauty", "EB",
        "#9D174D", "#FCE7F3",
        "Realce sua beleza"
    ),
    (
        "urban-style", "Urban Style", "US",
        "#18181B", "#F4F4F5",
        "Estilo em todos os momentos"
    ),
    (
        "techstore", "TechStore", "TS",
        "#111827", "#42D9C8",
        "Tecnologia para o seu dia a dia"
    ),
    (
        "arena-gamer", "Arena Gamer", "AG",
        "#312E81", "#A3E635",
        "Eleve o nível do seu jogo"
    )
]

PRODUTOS = {
    "mouse-gamer": "https://upload.wikimedia.org/wikipedia/commons/f/f4/CM_Storm_Inferno_Gaming_Mouse.jpg",
    "teclado": "https://upload.wikimedia.org/wikipedia/commons/5/5a/Mechanical_Keyboard.jpg",
    "monitor": "https://upload.wikimedia.org/wikipedia/commons/a/a4/Computer_monitor.jpg"
}


def baixar_imagem(nome, url):
    destino = BASE / "produtos" / f"{nome}.webp"
    destino.parent.mkdir(parents=True, exist_ok=True)

    if destino.exists():
        print(f"Imagem já existente: {destino}")
        return

    request = Request(
        url,
        headers={
            "User-Agent": "StockioSeed/1.0 (educational project)"
        }
    )

    with urlopen(request, timeout=30) as resposta:
        dados = resposta.read()

    imagem = Image.open(BytesIO(dados)).convert("RGB")
    imagem.thumbnail((700, 700))
    imagem.save(destino, "WEBP", quality=85)

    print(f"Imagem criada: {destino}")


def criar_avatares():
    pasta = BASE / "avatars"
    pasta.mkdir(parents=True, exist_ok=True)

    fonte = ImageFont.truetype("DejaVuSans-Bold.ttf", 100)

    for nome, iniciais, cor in USUARIOS:
        imagem = Image.new("RGB", (400, 400), cor)
        desenho = ImageDraw.Draw(imagem)

        desenho.text(
            (200, 200),
            iniciais,
            font=fonte,
            fill="white",
            anchor="mm"
        )

        destino = pasta / f"{nome}.png"

        imagem.save(destino)

        print(f"Avatar criado: {destino}")


def criar_imagens_lojas():
    pasta_logos = BASE / "lojas/logos"
    pasta_banners = BASE / "lojas/banners"

    pasta_logos.mkdir(parents=True, exist_ok=True)
    pasta_banners.mkdir(parents=True, exist_ok=True)

    fonte_logo = ImageFont.truetype(
        "DejaVuSans-Bold.ttf", 120
    )

    fonte_titulo = ImageFont.truetype(
        "DejaVuSans-Bold.ttf", 80
    )

    fonte_subtitulo = ImageFont.truetype(
        "DejaVuSans.ttf", 32
    )

    for slug, nome, iniciais, fundo, cor, frase in LOJAS:

        # Criar logo
        logo = Image.new("RGB", (512, 512), fundo)
        desenho = ImageDraw.Draw(logo)

        desenho.text(
            (256, 256),
            iniciais,
            font=fonte_logo,
            fill=cor,
            anchor="mm"
        )

        destino_logo = pasta_logos / f"{slug}.png"

        logo.save(destino_logo)

        print(f"Logo criado: {destino_logo}")

        # Criar banner
        banner = Image.new("RGB", (1200, 400), fundo)
        desenho = ImageDraw.Draw(banner)

        desenho.text(
            (60, 100),
            nome,
            font=fonte_titulo,
            fill=cor
        )

        desenho.text(
            (65, 210),
            frase,
            font=fonte_subtitulo,
            fill=cor
        )

        destino_banner = pasta_banners / f"{slug}.webp"

        banner.save(destino_banner, "WEBP", quality=85)

        print(f"Banner criado: {destino_banner}")


def main():
    print("\n--- Gerando avatares ---")
    criar_avatares()

    print("\n--- Gerando logos e banners ---")
    criar_imagens_lojas()

    print("\n--- Preparando imagens de produtos ---")

    for nome, url in PRODUTOS.items():
        try:
            baixar_imagem(nome, url)
        except Exception as erro:
            print(f"Erro ao baixar {nome}: {erro}")

    print("\nPreparação de imagens finalizada!")


if __name__ == "__main__":
    main()