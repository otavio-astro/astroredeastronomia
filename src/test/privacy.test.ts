import { describe, expect, it } from "vitest";
import { ownsMediaPath, realFollowerCount, searchResult } from "@/lib/privacy";

describe("Proteção de dados", () => {
  it("não retorna e-mail, senha ou campos extras na busca", () => {
    const person = { username: "otavio", bio: "Céu", avatar_path: null, email: "private@example.com", password: "private", location: "Privada", id: "private-id" };
    expect(searchResult(person)).toEqual({ username: "otavio", bio: "Céu", avatar_path: null });
  });
  it("não permite usar uma foto enviada por outra conta", () => {
    expect(ownsMediaPath("otavio", "outra-conta/foto.jpg")).toBe(false);
    expect(ownsMediaPath("otavio", "otavio/foto.jpg")).toBe(true);
    expect(ownsMediaPath("otavio", "otavio/../outra-conta/foto.jpg")).toBe(false);
    expect(ownsMediaPath("otavio", "seed/foto.jpg")).toBe(false);
  });
  it("conta observadores reais, sem somar um número informado pelo usuário", () => {
    expect(realFollowerCount(2)).toBe(2);
    expect(realFollowerCount(null)).toBe(0);
  });
});