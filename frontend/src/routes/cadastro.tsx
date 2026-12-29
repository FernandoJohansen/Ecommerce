import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { paginaMeta } from "@/lib/seo";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import logo from "@/assets/logo.png";
import { ApiError, apiFetch } from "@/lib/api";
import { setToken } from "@/lib/auth";
import { POLITICAS_VERSAO } from "@/lib/loja";

export const Route = createFileRoute("/cadastro")({
  head: () => paginaMeta({ titulo: "Criar conta", caminho: "/cadastro", noindex: true }),
  component: CadastroPage,
});

type SignupResponse = {
  access_token: string | null;
  needs_confirmation: boolean;
};

const inputClass =
  "rounded-none border-0 border-b border-foreground bg-transparent px-0 shadow-none focus-visible:ring-0";

const labelClass = "text-xs uppercase tracking-[0.2em] text-muted-foreground";

function CadastroPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [nome, setNome] = useState("");
  const [celular, setCelular] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [error, setError] = useState("");
  const [aceite, setAceite] = useState(false);
  const [loading, setLoading] = useState(false);
  const [aguardandoConfirmacao, setAguardandoConfirmacao] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!aceite) {
      setError("Aceite os Termos de uso e a Política de privacidade para continuar.");
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch<SignupResponse>("/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nome.trim(),
          phone: celular.trim(),
          email: email.trim(),
          password: senha,
          aceite_politicas: aceite,
          politicas_versao: POLITICAS_VERSAO,
        }),
      });
      if (data.access_token) {
        setToken(data.access_token);
        // Nada em cache de outra conta usada nesta aba
        queryClient.clear();
        navigate({ to: "/perfil" });
        return;
      }
      setAguardandoConfirmacao(true);
    } catch (err) {
      // O backend manda mensagem pronta (ex.: senha encontrada em vazamento)
      setError(
        err instanceof ApiError && err.detail
          ? err.detail
          : "Não foi possível criar a conta. Verifique os dados informados.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (aguardandoConfirmacao) {
    return (
      <main
        id="conteudo"
        className="flex min-h-screen items-center justify-center bg-background px-4"
      >
        <div className="w-full max-w-sm text-center">
          <Link to="/" className="mb-10 flex flex-col items-center gap-3">
            <img src={logo} alt="Carolina Viapiana" width={48} height={48} />
            <span className="serif text-2xl">Carolina Viapiana</span>
          </Link>
          <h1 className="serif mb-4 text-3xl">Confirme seu e-mail</h1>
          {/* Texto vale tanto para conta nova quanto para e-mail já cadastrado
              (o backend responde igual nos dois casos, de propósito) */}
          <p className="mb-8 text-sm text-muted-foreground">
            Se <strong>{email}</strong> ainda não tiver conta, você vai receber um link de
            confirmação. Depois de confirmar — ou se a conta já existir — é só entrar com sua senha.
          </p>
          <Link
            to="/login"
            className="text-xs uppercase tracking-[0.3em] underline underline-offset-4"
          >
            Ir para o login
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main
      id="conteudo"
      className="flex min-h-screen items-center justify-center bg-background px-4 py-10"
    >
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-10 flex flex-col items-center gap-3">
          <img src={logo} alt="Carolina Viapiana" width={48} height={48} />
          <span className="serif text-2xl">Carolina Viapiana</span>
        </Link>

        <h1 className="serif mb-8 text-4xl">Criar conta</h1>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="nome" className={labelClass}>
              Nome
            </Label>
            <Input
              id="nome"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
              maxLength={120}
              autoComplete="name"
              className={inputClass}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="celular" className={labelClass}>
              Celular
            </Label>
            <Input
              id="celular"
              type="tel"
              value={celular}
              onChange={(e) => setCelular(e.target.value)}
              required
              minLength={8}
              maxLength={20}
              placeholder="(42) 99999-9999"
              autoComplete="tel"
              className={inputClass}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className={labelClass}>
              E-mail
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className={inputClass}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="senha" className={labelClass}>
              Senha
            </Label>
            <Input
              id="senha"
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
              minLength={8}
              autoComplete="new-password"
              className={inputClass}
            />
            <p className="text-xs text-muted-foreground">Mínimo de 8 caracteres.</p>
          </div>

          <div className="flex items-start gap-3">
            <Checkbox
              id="aceite-politicas"
              checked={aceite}
              onCheckedChange={(v) => setAceite(v === true)}
              required
            />
            <Label htmlFor="aceite-politicas" className="text-sm font-light leading-relaxed">
              <span>
                Li e aceito os{" "}
                <a
                  href="/termos"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4"
                >
                  Termos de uso
                </a>{" "}
                e a{" "}
                <a
                  href="/privacidade"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4"
                >
                  Política de privacidade
                </a>
              </span>
            </Label>
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <Button
            type="submit"
            disabled={loading || !aceite}
            className="w-full rounded-none bg-foreground py-6 text-xs uppercase tracking-[0.3em] text-background hover:bg-foreground/90 disabled:opacity-50"
          >
            {loading ? "Criando conta…" : "Criar conta"}
          </Button>
        </form>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          Já tem conta?{" "}
          <Link to="/login" className="text-foreground underline underline-offset-4">
            Entrar
          </Link>
        </p>
      </div>
    </main>
  );
}
