import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// Configuracao de TESTE, sem R2 obrigatorio.
//
// incrementalCache/tagCache/queue em "dummy" (no-op): nada de cache
// incremental e persistido entre requisicoes. Na pratica, paginas com
// ISR/SSG re-renderizam no Worker em vez de servir do cache, e
// revalidacao por tag/fila nao tem efeito. Aceitavel para validar a
// hospedagem; NAO e a configuracao de producao.
//
// Para producao, trocar por cache incremental no R2
// (r2IncrementalCache, exige bucket + binding no wrangler.jsonc) e,
// se ISR sob demanda for necessario, tag cache e fila de revalidacao
// com Durable Objects. Ver https://opennext.js.org/cloudflare/caching
export default defineCloudflareConfig({
  incrementalCache: 'dummy',
  tagCache: 'dummy',
  queue: 'dummy',
});
