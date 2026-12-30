import { z } from 'zod';
import { AdminSettingsMapSchema } from '../settings-map.schema.js';

export const AdminPaymentGatewaySchema = z.looseObject({
  id: z.string().describe('Payment gateway ID.'),
  title: z.string().optional().describe('Payment gateway title on checkout.'),
  description: z
    .string()
    .optional()
    .describe('Payment gateway description on checkout.'),
  order: z
    .union([z.number(), z.string()])
    .optional()
    .describe('Payment gateway sort order.'),
  enabled: z.boolean().optional().describe('Payment gateway enabled status.'),
  method_title: z.string().describe('Payment gateway method title.'),
  method_description: z
    .string()
    .describe('Payment gateway method description.'),
  method_supports: z
    .array(z.string())
    .describe('Supported features for this payment gateway.'),
  settings: AdminSettingsMapSchema.optional().describe(
    'Payment gateway settings, keyed by setting ID.'
  ),
  needs_setup: z
    .boolean()
    .optional()
    .describe('Whether the gateway must be set up before it can be enabled.'),
  post_install_scripts: z
    .array(z.unknown())
    .optional()
    .describe('WordPress scripts to load after the gateway is installed.'),
  settings_url: z
    .string()
    .optional()
    .describe('URL of the gateway settings page in the WordPress admin.'),
  connection_url: z
    .string()
    .nullable()
    .optional()
    .describe('URL that connects the gateway to its provider, if any.'),
  setup_help_text: z
    .string()
    .nullable()
    .optional()
    .describe('Help text for setting up the gateway, if any.'),
  required_settings_keys: z
    .array(z.string())
    .optional()
    .describe('IDs of the settings that must be filled in.'),
  _links: z.object({
    self: z.array(z.object({ href: z.string() })),
    collection: z.array(z.object({ href: z.string() })),
  }),
});

export type AdminPaymentGateway = z.infer<typeof AdminPaymentGatewaySchema>;
