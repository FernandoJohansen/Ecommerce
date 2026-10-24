"""Varredura LGPD de anonimização (main._anonimizar_pedidos_antigos).

Usa um cliente Supabase falso que só grava a cadeia de chamadas — nenhum
acesso ao banco. Garante que os filtros usam colunas que existem de verdade
(o audit_log não tem `recurso_id`) e que o passo do audit_log roda em toda
passada, independente dos pedidos anonimizados agora.
"""

import os

os.environ.setdefault("SUPABASE_URL", "https://test-project.supabase.co")
os.environ.setdefault("SUPABASE_KEY", "test-service-role-key-for-unit-tests-only")
os.environ.setdefault("ENVIRONMENT", "development")

from unittest.mock import MagicMock, patch

from app import main
from app.services import audit_service


class _FakeQuery:
    def __init__(self, fake, table):
        self._fake = fake
        self.table = table
        self.calls: list[tuple] = []
        self._negar = False

    def __getattr__(self, nome):
        if nome == "not_":
            self._negar = True
            return self

        def _metodo(*args, **kwargs):
            if nome == "execute":
                return MagicMock(data=self._fake.respostas(self))
            prefixo = "not_." if self._negar else ""
            self._negar = False
            self.calls.append((prefixo + nome, args))
            return self

        return _metodo

    def metodos(self) -> list[str]:
        return [c[0] for c in self.calls]


class _FakeSupabase:
    def __init__(self, dados: dict | None = None):
        self.queries: list[_FakeQuery] = []
        self._dados = dados or {}

    def table(self, nome):
        q = _FakeQuery(self, nome)
        self.queries.append(q)
        return q

    def respostas(self, query: _FakeQuery):
        resposta = self._dados.get((query.table, query.calls[0][0]))
        if callable(resposta):
            return resposta(query)
        return resposta or []

    def de(self, tabela: str) -> list[_FakeQuery]:
        return [q for q in self.queries if q.table == tabela]


def _rodar(fake: _FakeSupabase) -> None:
    with patch("app.core.database.supabase", fake):
        main._anonimizar_pedidos_antigos()


def _colunas_audit_log() -> set[str]:
    """Colunas que o audit_service grava, mais o created_at default do banco."""
    capturado: dict = {}
    with patch.object(audit_service, "insert_evento", side_effect=capturado.update):
        audit_service.registrar_auditoria(None, "pedido.excluir", "pedido", "x", {})
    return set(capturado) | {"id", "created_at"}


class TestAuditLog:
    def test_roda_mesmo_sem_pedidos_anonimizados(self):
        fake = _FakeSupabase()
        _rodar(fake)
        assert len(fake.de("audit_log")) == 1

    def test_filtra_por_idade_do_registro_de_exclusao(self):
        fake = _FakeSupabase()
        _rodar(fake)
        q = fake.de("audit_log")[0]
        assert q.calls[0] == ("update", ({"detalhes": None},))
        filtros = dict(q.calls[1:])
        assert filtros["eq"] == ("acao", "pedido.excluir")
        assert filtros["lt"][0] == "created_at"
        assert filtros["not_.is_"] == ("detalhes", "null")

    def test_filtros_usam_colunas_reais_do_audit_log(self):
        fake = _FakeSupabase()
        _rodar(fake)
        colunas = _colunas_audit_log()
        assert "recurso_id" not in colunas
        for metodo, args in fake.de("audit_log")[0].calls[1:]:
            assert args[0] in colunas, f"{metodo} usa coluna inexistente {args[0]!r}"

    def test_cutoff_igual_ao_dos_pedidos(self):
        fake = _FakeSupabase()
        _rodar(fake)
        cutoff_pedidos = dict(fake.de("pedidos")[0].calls[1:])["lt"]
        cutoff_audit = dict(fake.de("audit_log")[0].calls[1:])["lt"]
        assert cutoff_pedidos == cutoff_audit
