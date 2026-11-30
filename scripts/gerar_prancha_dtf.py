from PIL import Image
import os

def cm_to_px(cm, dpi=300):
    return int(round((cm / 2.54) * dpi))

def remover_fundo_branco(img, tolerancia=240):
    img = img.convert("RGBA")
    dados = img.getdata()
    novos_dados = []
    for item in dados:
        if item[0] > tolerancia and item[1] > tolerancia and item[2] > tolerancia:
            novos_dados.append((255, 255, 255, 0))
        else:
            novos_dados.append(item)
    img.putdata(novos_dados)
    return img

def montar_prancha():
    dpi = 300
    largura_prancha = cm_to_px(57, dpi)   # 6732 px
    altura_prancha = cm_to_px(100, dpi)   # 11811 px
    altura_boneca = cm_to_px(22, dpi)     # 2598 px

    origem = "app/static/assets/base/boneca_matriz.png"
    destino = "app/static/dtf_pranchas/prancha_57x100_300dpi.png"

    boneca = Image.open(origem)
    boneca = remover_fundo_branco(boneca)

    # Recorta bordas transparentes excedentes para medir os 22 cm reais do desenho
    bbox = boneca.getbbox()
    if bbox:
        boneca = boneca.crop(bbox)

    proporcao = altura_boneca / boneca.height
    largura_boneca = int(round(boneca.width * proporcao))
    boneca = boneca.resize((largura_boneca, altura_boneca), Image.Resampling.LANCZOS)

    prancha = Image.new("RGBA", (largura_prancha, altura_prancha), (0, 0, 0, 0))

    colunas = 3
    linhas = 4
    espaco_x = (largura_prancha - (colunas * largura_boneca)) // (colunas + 1)
    espaco_y = (altura_prancha - (linhas * altura_boneca)) // (linhas + 1)

    for linha in range(linhas):
        for coluna in range(colunas):
            x = espaco_x + coluna * (largura_boneca + espaco_x)
            y = espaco_y + linha * (altura_boneca + espaco_y)
            prancha.paste(boneca, (x, y), boneca)

    prancha.save(destino, "PNG", dpi=(dpi, dpi))
    print(f"Prancha gerada: {destino} ({largura_prancha}x{altura_prancha} px @ {dpi} DPI)")

if __name__ == "__main__":
    montar_prancha()
    