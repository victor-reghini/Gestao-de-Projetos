# Changelog

Alterações do Gestor de Projetos e Ideias, no formato de [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).
Este arquivo começa em dezembro de 2026; o histórico anterior está nos commits e pull requests.

## [Não lançado]

### Corrigido
- Gravar um projeto, uma atividade ou uma ideia sobrescrevia o cadastro do dono na tabela `user`:
  o e-mail virava um endereço provisório (ou um fixo, no caso de projetos). Agora essas gravações só
  criam o usuário quando ele ainda não existe.
- O cadastro (nome, e-mail e foto) passa a ser sincronizado em todo login, não só no cadastro por
  e-mail e senha. Isso também conserta os registros já sobrescritos, no próximo acesso de cada pessoa.
