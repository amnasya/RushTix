-- Hanya mode safe: satu pengguna maksimal satu tiket per konser.
ALTER TABLE orders ADD CONSTRAINT orders_concert_user_unique UNIQUE (concert_id, user_id);
