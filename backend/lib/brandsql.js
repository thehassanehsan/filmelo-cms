// Gives every client a brand. Run at start, when a client is added, and before ORION's data is matched.
module.exports = `INSERT INTO brands (name,client_id) SELECT c.company_name, c.id FROM clients c WHERE NOT EXISTS (SELECT 1 FROM brands b WHERE b.client_id=c.id) ON CONFLICT DO NOTHING`;
