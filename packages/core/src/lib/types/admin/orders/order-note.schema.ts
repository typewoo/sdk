import { z } from 'zod';

/**
 * Order note
 */
export const AdminOrderNoteSchema = z.looseObject({
  id: z.number().describe('Unique identifier for the resource.'),
  author: z.string().describe('Order note author.'),
  date_created: z
    .string()
    .describe("The date the order note was created, in the site's timezone."),
  date_created_gmt: z
    .string()
    .describe('The date the order note was created, as GMT.'),
  note: z.string().optional().describe('Order note content.'),
  customer_note: z
    .boolean()
    .default(false)
    .optional()
    .describe(
      'If true, the note will be shown to customers and they will be notified. If false, the note will be for admin reference only.'
    ),
  added_by_user: z
    .boolean()
    .default(false)
    .optional()
    .describe(
      'If true, this note will be attributed to the current user. If false, the note will be attributed to the system.'
    ),
  _links: z
    .object({
      self: z.array(z.object({ href: z.string() })),
      collection: z.array(z.object({ href: z.string() })),
      up: z.array(z.object({ href: z.string() })),
    })
    .optional(),
});

export type AdminOrderNote = z.infer<typeof AdminOrderNoteSchema>;

/**
 * Query parameters for GET /orders/{id}/notes. Without `page` or `per_page`
 * WooCommerce returns every note.
 */
export const AdminOrderNoteQueryParamsSchema = z.looseObject({
  context: z
    .enum(['view', 'edit'])
    .default('view')
    .optional()
    .describe(
      'Scope under which the request is made; determines fields present in response.'
    ),
  type: z
    .enum(['any', 'customer', 'internal'])
    .default('any')
    .optional()
    .describe('Limit result to customers or internal notes.'),
  page: z.number().optional().meta({
    description: 'Page of order notes to retrieve. Pagination is opt-in.',
    since: '11.4',
  }),
  per_page: z.number().optional().meta({
    description:
      'Maximum number of order notes per page (up to 100; 10 when only `page` is sent).',
    since: '11.4',
  }),
});

export type AdminOrderNoteQueryParams = z.input<
  typeof AdminOrderNoteQueryParamsSchema
>;

/**
 * Order note request parameters for POST /orders/{id}/notes (create).
 * WooCommerce order notes are append-only — no update endpoint exists.
 */
export const AdminOrderNoteCreateRequestSchema = z.looseObject({
  note: z.string().describe('Order note content.'),
  customer_note: z
    .boolean()
    .default(false)
    .optional()
    .describe(
      'If true, the note will be shown to customers and they will be notified. If false, the note will be for admin reference only.'
    ),
  added_by_user: z
    .boolean()
    .default(false)
    .optional()
    .describe(
      'If true, this note will be attributed to the current user. If false, the note will be attributed to the system.'
    ),
  order_id: z.number().optional().describe('The order ID.'),
});

export type AdminOrderNoteCreateRequest = z.input<
  typeof AdminOrderNoteCreateRequestSchema
>;
