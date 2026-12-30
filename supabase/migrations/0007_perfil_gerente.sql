-- Novo perfil "gerente". Fica numa migração separada porque o valor novo de um
-- enum só pode ser usado depois que a transação que o criou termina.
alter type papel add value if not exists 'gerente';
