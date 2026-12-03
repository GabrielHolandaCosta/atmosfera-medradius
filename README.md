# Atmosfera Medradius

Portal interno de setores, com contas individuais e permissões administradas no servidor. O projeto não contém os dados de contatos ou IPs do diretório de ramais.

## Executar

Requer Node.js 22.13 ou superior com `node:sqlite`. Em Node 22, pode ser necessário iniciar com `node --experimental-sqlite server.js`. Recomendamos Node 24 LTS ou posterior.

Defina as variáveis de ambiente `ADMIN_USERNAME` e `ADMIN_PASSWORD` (no mínimo 12 caracteres) antes da primeira execução; opcionalmente defina `ADMIN_NAME`. Execute `npm start` e acesse http://localhost:3000. O primeiro administrador só é criado quando o banco está vazio. Depois, remova a senha inicial das variáveis e use a área Administração para criar usuários, ativar contas, escolher setores e redefinir senhas. O administrador entra por qualquer setor e acessa Administração no cabeçalho.

## Hospedagem

Este projeto precisa de um serviço Node com armazenamento persistente; GitHub Pages e hospedagem estática não executam a autenticação. Configure `NODE_ENV=production`, `HOST=0.0.0.0`, `PORT` (se necessário) e `DATA_DIR` apontando para um volume persistente privado, com backup. O SQLite e os cookies de sessão devem estar atrás de HTTPS. Use uma única instância: a limitação de tentativas é local ao processo e SQLite não é um banco distribuído. Configure proxy/rede adequados e proteção adicional contra ataques antes de uso em produção. Não publique o diretório de dados, segredos ou banco.

Os links de TI e Recepção são os endereços fornecidos. O portal controla quem visualiza seus links; ele não substitui autenticação nem bloqueia o acesso direto aos sistemas externos. Configure permissões em cada sistema separadamente. Outros setores exibem uma mensagem de espaço em preparação. Os links e setores ficam em `server.js` para manutenção pela TI.

## Verificação

`npm test` executa testes de autenticação, autorização, administração e sessão usando um banco temporário. A preferência do sistema por movimento reduzido é respeitada; o portal oferece navegação por teclado e central de ajuda.

### Iniciar no Windows

Dê dois cliques em `Iniciar Atmosfera.bat`. Na primeira execução, informe o login e uma senha de pelo menos 12 caracteres para o administrador; a senha aparece enquanto é digitada. Mantenha a janela aberta enquanto usa o portal. É necessário instalar o Node.js 24 LTS ou superior. O banco fica na pasta `data` deste computador: mantenha uma cópia de segurança e não compartilhe essa pasta publicamente. Para acesso por outras pessoas e dispositivos de forma contínua e segura, configure a hospedagem descrita acima.


### Acesso administrativo, aparência e ajuda

O botão **Administração** fica no cabeçalho desde a página inicial. Entre com a conta de administrador criada na primeira execução para criar usuários e definir seus setores. Usuários comuns não podem entrar na administração. O botão **Preto e branco** alterna a aparência e guarda a preferência no navegador. Em **Ajuda**, escolha **Iniciar guia interativo** para conhecer os principais controles com destaques na tela.
