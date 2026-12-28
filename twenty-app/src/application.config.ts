import { defineApplication } from 'twenty-sdk/define';

// This App is applied AS the workspace Custom application (ADR 0007): only that application may
// declare roles for users and API keys, and field-level permissions. Its identifier differs in
// every workspace, so `make apply` looks it up and passes it in.
const customApplicationId = process.env.TWENTY_CUSTOM_APP_ID;
if (!customApplicationId) {
  throw new Error('TWENTY_CUSTOM_APP_ID is not set: run this App through `make apply`');
}

export default defineApplication({
  universalIdentifier: customApplicationId,
  displayName: 'Custom',
  description: '',
  // The Custom application's default role. Same identifier in every workspace (spike S3).
  defaultRoleUniversalIdentifier: 'b5b505e2-8834-457f-a301-f1f4694fe365',
  applicationVariables: {
    // The App's own facade key (caller `crm`, ADR 0016). `make apply` sets its value; only App code on
    // the server can read it, never a page (spike S21).
    FACADE_API_KEY: {
      universalIdentifier: 'f67ec1be-50ca-434f-87bf-ae16c29b5d18',
      isSecret: true,
      description: 'The API facade key the App uses. Set by make apply.',
    },
  },
});
