export class WelcomeDto {
  message!: string;
  name!: string;
  description!: string;
  version!: string;
  healthCheck!: string;
  restApi!: string;
  // Only outside production, where the docs are registered.
  swaggerDocs?: string;
  authEndpointsDocs?: string;
}
