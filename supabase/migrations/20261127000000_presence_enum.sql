-- Teranga Santé — statut « Hors ligne » des professionnels.
-- À EXÉCUTER SEUL (puis Run), avant 20261127000100_presence.sql : PostgreSQL n'autorise pas
-- l'usage d'une nouvelle valeur d'énumération dans la même exécution que son ajout.
alter type public.pro_status add value if not exists 'offline';
