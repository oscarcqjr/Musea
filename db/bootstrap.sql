-- Provisiona el clúster privado desde psql como administrador. No borra datos ni roles.
-- format con %I escapa el nombre como identificador. LOGIN permite conectar por peer.
SELECT format('CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT', role_name)
-- El producto cartesiano define tres roles por cada entorno aislado.
FROM (SELECT 'musea_' || env || '_' || task AS role_name
      FROM unnest(ARRAY['dev','test']) env
      CROSS JOIN unnest(ARRAY['owner','reader','seed','member']) task) names
-- Una segunda ejecución conserva los roles ya existentes.
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = role_name)
-- psql ejecuta cada fila como sentencia independiente.
\gexec
-- CREATE DATABASE requiere ejecutarse fuera de una transacción y el propietario migra su base.
SELECT format('CREATE DATABASE %I OWNER %I', db, db || '_owner')
FROM unnest(ARRAY['musea_dev','musea_test']) db
-- El catálogo hace repetible la creación sin restaurar ni truncar bases.
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = db)
\gexec
-- Quitar a PUBLIC conexión y creación de tablas temporales por defecto.
REVOKE ALL ON DATABASE musea_dev, musea_test FROM PUBLIC;
-- Solo el cargador y el lector del entorno reciben conexión adicional al propietario.
GRANT CONNECT ON DATABASE musea_dev TO musea_dev_seed, musea_dev_reader, musea_dev_member;
GRANT CONNECT ON DATABASE musea_test TO musea_test_seed, musea_test_reader, musea_test_member;
