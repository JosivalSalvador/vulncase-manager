#!/bin/bash
# Roda uma única vez, quando o volume do MySQL é criado: o MySQL só executa os
# arquivos desta pasta na primeira inicialização.
#
# A imagem oficial dá ao MYSQL_USER "ALL" no banco MYSQL_DATABASE. Aqui isso é
# trocado só pelo que a API precisa. O mesmo usuário roda o "prisma migrate
# deploy", então ele ainda precisa mexer nas tabelas (CREATE, ALTER, DROP,
# INDEX, REFERENCES). Ficam de fora o GRANT OPTION, o LOCK TABLES, gatilhos,
# eventos, rotinas, views e qualquer outro banco.
#
# O "prisma migrate dev" cria um banco temporário (prisma_migrate_shadow_db_*)
# a cada uso, e por isso o usuário também recebe acesso a bancos com esse nome.
#
# Este script não usa "set -e" nem "exit" de propósito: se o arquivo não estiver
# marcado como executável, a imagem o carrega com "source" dentro do próprio
# entrypoint, e essas opções mudariam o comportamento dele.

# A imagem escapa o "_" do nome do banco ao dar o acesso (senão ele valeria
# como curinga). O REVOKE precisa citar o banco do mesmo jeito.
app_db="${MYSQL_DATABASE//_/\\_}"

mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" <<SQL
REVOKE ALL PRIVILEGES ON \`${app_db}\`.* FROM '${MYSQL_USER}'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES ON \`${app_db}\`.* TO '${MYSQL_USER}'@'%';
GRANT ALL ON \`prisma\_migrate\_shadow\_db\_%\`.* TO '${MYSQL_USER}'@'%';
SQL