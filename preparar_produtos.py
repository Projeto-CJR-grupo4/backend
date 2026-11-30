from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError
from io import BytesIO
from PIL import Image
import json
import re
import html
import time

BASE = Path("prisma/seed-assets")

PRODUTOS = {
    # Mercado Central
    "arroz": "Bag of rice 20221028 150305.jpg",
    "cafe": "Coffee package.jpg",
    "suco-laranja": "Orange juice 1 edit1.jpg",

    # Essência Beauty
    "perfume-floral": "Perfume bottle.jpg",
    "hidratante-facial": "Moisturizer.jpg",
    "batom": "Lipstick.jpg",

    # Urban Style
    "camiseta": "White T shirt.jpg",
    "tenis": "Sneakers .jpg",
    "bone": "Baseball cap.jpg",

    # TechStore
    "notebook-8gb": "Portable eteint.png",
    "ssd-256": "Samsung MZVLQ256HAJD-000H1.png",
    "ram-8gb": "Memory modules.jpg",
    "fone-bluetooth": "Havit H600BT Bluetooth Foldable Headphone.jpg",
    "fone-com-fio": "Auriculares Blancos.jpg",
    "caixa-som": "Bluetooth-Lautsprecher.jpg",
    "smartphone-128": "Blackview A60 Smartphone Android mobile phone front screen in standby mode.jpg",

    # Arena Gamer
    "ps5": "PlayStation 5 and DualSense.jpg",
    "controle": "Playstation Dualsense controller.jpg",
    "headset": "PS4-Headset.jpg"
}


def requisicao(url):
    time.sleep(5)

    request = Request(
        url,
        headers={
            "User-Agent": "StockioSeed/1.0 (educational project)"
        }
    )

    with urlopen(request, timeout=40) as resposta:
        return resposta.read()


def limpar_texto(texto):
    return html.unescape(
        re.sub(r"<[^>]+>", "", texto)
    ).strip()


def buscar_informacoes(arquivo):
    parametros = urlencode({
        "action": "query",
        "titles": f"File:{arquivo}",
        "prop": "imageinfo",
        "iiprop": "url|extmetadata",
        "format": "json",
        "redirects": "1"
    })

    url = (
        "https://commons.wikimedia.org/w/api.php?"
        + parametros
    )

    resposta = json.loads(requisicao(url))

    paginas = resposta["query"]["pages"]
    pagina = next(iter(paginas.values()))

    if "imageinfo" not in pagina:
        raise ValueError("Imagem não encontrada")

    return pagina["imageinfo"][0]


def preparar_imagem(nome, arquivo):
    destino = BASE / "produtos" / f"{nome}.webp"
    destino.parent.mkdir(parents=True, exist_ok=True)

    informacoes = buscar_informacoes(arquivo)
    metadados = informacoes["extmetadata"]

    autor = limpar_texto(
        metadados.get("Artist", {}).get("value", "")
    )

    licenca = limpar_texto(
        metadados.get("LicenseShortName", {}).get("value", "")
    )

    url_licenca = metadados.get(
        "LicenseUrl", {}
    ).get("value", "")

    fonte = informacoes["descriptionurl"]

    licenca_permitida = (
        re.fullmatch(r"CC BY(?:-SA)? \d+(?:\.\d+)?", licenca)
        or licenca.startswith("CC0")
        or licenca.lower() == "public domain"
    )

    if not licenca_permitida:
        raise ValueError(f"Licença não reconhecida: {licenca}")

    if not destino.exists():
        dados = requisicao(informacoes["url"])

        imagem = Image.open(BytesIO(dados)).convert("RGB")
        imagem.thumbnail((700, 700))
        imagem.save(destino, "WEBP", quality=85)

        print(f"Imagem criada: {destino}")

    else:
        print(f"Imagem já existente: {destino}")

    return (
        f"## {nome}.webp\n\n"
        f"- Autor: {autor or 'Consultar fonte'}\n"
        f"- Licença: {licenca}\n"
        f"- Link da licença: {url_licenca}\n"
        f"- Fonte: {fonte}\n"
        f"- Alterações: redimensionamento e conversão para WebP.\n\n"
    )


def main():
    BASE.mkdir(parents=True, exist_ok=True)

    destino_creditos = BASE / "CREDITOS-produtos.md"

    if destino_creditos.exists():
        creditos = destino_creditos.read_text(
            encoding="utf-8"
        )
    else:
        creditos = "# Créditos das imagens dos produtos\n\n"

    print("\n--- Preparando imagens pendentes ---\n")

    for nome, arquivo in PRODUTOS.items():
        destino = BASE / "produtos" / f"{nome}.webp"

        if destino.exists() and f"## {nome}.webp\n" in creditos:
            print(f"Imagem já preparada: {nome}")
            continue

        try:
            novo_credito = preparar_imagem(nome, arquivo)

            if f"## {nome}.webp\n" not in creditos:
                creditos += novo_credito

            destino_creditos.write_text(
                creditos,
                encoding="utf-8"
            )

        except HTTPError as erro:
            if erro.code == 429:
                print("\nLimite de requisições atingido.")
                print(
                    "Retry-After:",
                    erro.headers.get("Retry-After")
                    or "Não informado"
                )
                print("Interrompendo os downloads.")
                break

            print(f"Erro em {nome}: {erro}")

        except Exception as erro:
            print(f"Erro em {nome}: {erro}")

    pendentes = [
        nome
        for nome in PRODUTOS
        if not (
            (BASE / "produtos" / f"{nome}.webp").exists()
            and f"## {nome}.webp\n" in creditos
        )
    ]

    print("\n--- Resultado final ---")

    if pendentes:
        print(f"Imagens pendentes: {len(pendentes)}")

        for nome in pendentes:
            print(f"- {nome}")

    else:
        print("Todas as imagens foram preparadas!")

    print("\nPreparação encerrada!")


if __name__ == "__main__":
    main()