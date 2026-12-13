-- The business is in India: experiences price in rupees. Amounts are unchanged; staff reprice in the editor.
-- Stored bookings keep the currency they were quoted in.
UPDATE `experiences` SET `price` = json_set(`price`, '$.currency', 'INR') WHERE json_extract(`price`, '$.currency') <> 'INR';
