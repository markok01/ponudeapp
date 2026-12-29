import { execute, query, type RowDataPacket } from "@/lib/db";
import type { Customer, CustomerInput, CustomerQuote, CustomerWithQuotes } from "@/types";

interface CustomerRow extends RowDataPacket {
  id: number;
  name: string;
  tax_id: string | null;
  address: string | null;
  email: string | null;
  phone: string | null;
  quote_count?: number;
  created_at: string;
}

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed ? trimmed : null;
}

function mapCustomer(row: CustomerRow): Customer {
  return {
    id: row.id,
    name: row.name,
    tax_id: row.tax_id ?? null,
    address: row.address ?? null,
    email: row.email ?? null,
    phone: row.phone ?? null,
    quote_count: Number(row.quote_count ?? 0),
    created_at: row.created_at,
  };
}

const SELECT = `
  SELECT c.*,
         (SELECT COUNT(*) FROM quotes q
          WHERE q.customer_id = c.id AND q.organization_id = c.organization_id) AS quote_count
  FROM customers c
`;

/** Za ceo spisak ponude se broje odjednom, ne posebno za svakog kupca. */
const SELECT_ALL = `
  SELECT c.*, COALESCE(counts.quote_count, 0) AS quote_count
  FROM customers c
  LEFT JOIN (
    SELECT customer_id, COUNT(*) AS quote_count
    FROM quotes WHERE organization_id = ? GROUP BY customer_id
  ) counts ON counts.customer_id = c.id
`;

export async function listCustomers(
  organizationId: number,
  search?: string,
): Promise<Customer[]> {
  const q = search?.trim();
  const rows = await query<CustomerRow[]>(
    q
      ? `${SELECT_ALL}
         WHERE c.organization_id = ?
           AND (c.name LIKE ? OR c.tax_id LIKE ? OR c.email LIKE ?)
         ORDER BY c.name ASC`
      : `${SELECT_ALL} WHERE c.organization_id = ? ORDER BY c.name ASC`,
    q
      ? [organizationId, organizationId, `%${q}%`, `%${q}%`, `%${q}%`]
      : [organizationId, organizationId],
  );
  return rows.map(mapCustomer);
}

interface CustomerQuoteRow extends RowDataPacket, CustomerQuote {
  customer_id: number;
}

/** Spisak za stranicu Kupci: uz svakog kupca i kad su napravljene njegove ponude. */
export async function listCustomersWithQuotes(
  organizationId: number,
  search?: string,
): Promise<CustomerWithQuotes[]> {
  const [customers, quotes] = await Promise.all([
    listCustomers(organizationId, search),
    query<CustomerQuoteRow[]>(
      `SELECT id, customer_id, quote_number, created_at FROM quotes
       WHERE organization_id = ? AND customer_id IS NOT NULL
       ORDER BY created_at DESC, id DESC`,
      [organizationId],
    ),
  ]);
  const byCustomer = new Map<number, CustomerQuote[]>();
  for (const { id, customer_id, quote_number, created_at } of quotes) {
    const list = byCustomer.get(customer_id) ?? [];
    list.push({ id, quote_number, created_at });
    byCustomer.set(customer_id, list);
  }
  return customers.map((customer) => ({
    ...customer,
    quotes: byCustomer.get(customer.id) ?? [],
  }));
}

export async function getCustomerById(
  organizationId: number,
  id: number,
): Promise<Customer | null> {
  const rows = await query<CustomerRow[]>(
    `${SELECT} WHERE c.id = ? AND c.organization_id = ?`,
    [id, organizationId],
  );
  return rows[0] ? mapCustomer(rows[0]) : null;
}

export async function createCustomer(
  organizationId: number,
  input: CustomerInput,
): Promise<Customer> {
  const name = input.name.trim();
  if (!name) throw new Error("Ime kupca je obavezno");
  const result = await execute(
    `INSERT INTO customers (organization_id, name, tax_id, address, email, phone)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      organizationId,
      name,
      clean(input.tax_id),
      clean(input.address),
      clean(input.email),
      clean(input.phone),
    ],
  );
  const created = await getCustomerById(organizationId, result.insertId);
  if (!created) throw new Error("Kupac nije sačuvan");
  return created;
}

export async function updateCustomer(
  organizationId: number,
  id: number,
  input: CustomerInput,
): Promise<Customer> {
  const existing = await getCustomerById(organizationId, id);
  if (!existing) throw new Error("Kupac nije pronađen");
  const name = input.name.trim();
  if (!name) throw new Error("Ime kupca je obavezno");
  await execute(
    `UPDATE customers
     SET name = ?, tax_id = ?, address = ?, email = ?, phone = ?
     WHERE id = ? AND organization_id = ?`,
    [
      name,
      clean(input.tax_id),
      clean(input.address),
      clean(input.email),
      clean(input.phone),
      id,
      organizationId,
    ],
  );
  const updated = await getCustomerById(organizationId, id);
  if (!updated) throw new Error("Kupac nije pronađen");
  return updated;
}

export async function deleteCustomer(organizationId: number, id: number): Promise<void> {
  const existing = await getCustomerById(organizationId, id);
  if (!existing) throw new Error("Kupac nije pronađen");
  await execute(
    `UPDATE quotes SET customer_id = NULL WHERE customer_id = ? AND organization_id = ?`,
    [id, organizationId],
  );
  await execute(`DELETE FROM customers WHERE id = ? AND organization_id = ?`, [
    id,
    organizationId,
  ]);
}

/** Veže ponudu za postojećeg kupca ili napravi novog po imenu. Ime na ponudi je snapshot. */
export async function resolveCustomerForQuote(
  organizationId: number,
  input: { customer_id?: number | null; customer_name: string },
): Promise<{ id: number; name: string }> {
  if (input.customer_id) {
    const existing = await getCustomerById(organizationId, input.customer_id);
    if (!existing) throw new Error("Kupac nije pronađen");
    return { id: existing.id, name: existing.name };
  }

  const name = input.customer_name.trim();
  if (!name) throw new Error("Ime kupca je obavezno");

  const rows = await query<CustomerRow[]>(
    `SELECT * FROM customers
     WHERE organization_id = ? AND LOWER(name) = LOWER(?)
     ORDER BY id ASC LIMIT 1`,
    [organizationId, name],
  );
  if (rows[0]) return { id: rows[0].id, name: rows[0].name };

  const created = await createCustomer(organizationId, { name });
  return { id: created.id, name: created.name };
}
