import { copyFile, mkdir } from "fs/promises";
import { join, dirname } from "path";

const BASE_URL = process.env.SEED_API_URL || "http://localhost:3001";

export async function copiarImagem(
    pasta: "avatars" | "lojas" | "produtos",
    arquivo: string
) {
    const origem = join(
        process.cwd(),
        "prisma",
        "seed-assets",
        pasta,
        arquivo
    );

    const destino = join(
        process.cwd(),
        "uploads",
        pasta,
        "seed",
        arquivo
    );

    await mkdir(dirname(destino), { recursive: true });

    await copyFile(origem, destino);

    return `${BASE_URL}/uploads/${pasta}/seed/${arquivo}`;
}