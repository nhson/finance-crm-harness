// What the ETL sends for a customer (spec 5.4 PUT /v1/people/{externalId}), validated and
// normalised: the phone becomes +84….
import { z } from 'zod';
import { IsoDate, NationalId, VnPhone } from './schemas.js';
import { PROVINCES } from './province.js';

export const CustomerRequest = z.strictObject({
  fullName: z.string().trim().min(1).max(200),
  phone: VnPhone,
  nationalId: NationalId.optional(),
  email: z.email().max(200).optional(),
  dateOfBirth: IsoDate.optional(),
  province: z.enum(PROVINCES).optional(),
});

export type Customer = z.output<typeof CustomerRequest>;
