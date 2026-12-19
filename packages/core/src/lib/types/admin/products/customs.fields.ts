import { z } from 'zod';

const COMMODITY_CODE =
  'Customs commodity code containing 6 to 14 digits. Punctuation and spaces are removed.';
const COUNTRY_OF_ORIGIN = 'Two-letter country of origin code.';
const DESCRIPTION =
  'Plain-text customs description, up to 35 characters, without emoji or special symbols such as ™.';
const INHERITED =
  ' In view context, an empty value inherits the parent value; in edit context, only the stored value is returned (null when inherited).';

const customsFields = (suffix: string) => ({
  customs_commodity_code: z
    .string()
    .nullable()
    .optional()
    .meta({ description: COMMODITY_CODE + suffix, since: '11.3' }),
  customs_country_of_origin: z
    .string()
    .nullable()
    .optional()
    .meta({ description: COUNTRY_OF_ORIGIN + suffix, since: '11.3' }),
  customs_description: z
    .string()
    .nullable()
    .optional()
    .meta({ description: DESCRIPTION + suffix, since: '11.3' }),
});

/** Customs fields of a product, the same in requests and responses. */
export const productCustomsFields = customsFields('');

/** Customs fields of a variation, which can inherit them from its product. */
export const variationCustomsFields = customsFields(INHERITED);
