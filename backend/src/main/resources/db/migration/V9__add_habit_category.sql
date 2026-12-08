-- Add category column to habits table
ALTER TABLE habits ADD COLUMN IF NOT EXISTS category VARCHAR(100);
