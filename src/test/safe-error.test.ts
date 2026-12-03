import { describe, expect, it } from "vitest";
import { safeInteractionError } from "@/lib/safe-error";

const databaseError = {
  code: "23503",
  message: 'insert into "post_comments" violates foreign key constraint "post_comments_post_id_fkey"',
};

describe("safeInteractionError", () => {
  it("não expõe detalhes do banco ao curtir uma publicação inexistente", () => {
    const error = safeInteractionError(databaseError, "Não foi possível curtir esta publicação.", true);
    expect(error?.message).toBe("Não foi possível curtir esta publicação.");
    expect(error?.message).not.toContain(databaseError.message);
  });

  it("não expõe detalhes do banco ao comentar uma publicação inexistente", () => {
    const error = safeInteractionError(databaseError, "Não foi possível comentar nesta publicação.");
    expect(error?.message).toBe("Não foi possível comentar nesta publicação.");
    expect(error?.message).not.toContain(databaseError.message);
  });

  it("não expõe detalhes do banco ao observar um perfil inexistente", () => {
    const error = safeInteractionError(databaseError, "Não foi possível observar este perfil.", true);
    expect(error?.message).toBe("Não foi possível observar este perfil.");
    expect(error?.message).not.toContain(databaseError.message);
  });

  it("mantém curtidas e observações repetidas como ações sem erro", () => {
    expect(safeInteractionError({ code: "23505" }, "Erro", true)).toBeNull();
  });
});
