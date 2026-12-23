// OC-19: fonte unica dos textos legais exibidos neste frontend.
// O mesmo conteudo e publicado no painel (app-appetito-frontend) e no
// cardapio (app-appetito-cardapio-frontend). Ao alterar um texto, suba a
// versao correspondente nos dois repositorios e atualize a data.
//
// Campos marcados [PENDENTE: ...] sao dados juridicos que o Andre ainda
// nao forneceu. Nao invente valores: eles precisam ser preenchidos e os
// textos revisados antes do go-live.

export const TERMS_VERSION = '1.0';
export const PRIVACY_VERSION = '1.0';
export const LEGAL_UPDATED_AT = '21 de dezembro de 2026';

export interface LegalSection {
  heading: string;
  paragraphs: string[];
}

export interface LegalDocument {
  title: string;
  version: string;
  intro: string;
  sections: LegalSection[];
}

export const TERMS_DOCUMENT: LegalDocument = {
  title: 'Termos de Uso',
  version: TERMS_VERSION,
  intro:
    'Estes termos regulam o uso do Appetito pelo restaurante que contrata a plataforma. Ao criar a conta e marcar o aceite no cadastro, o restaurante concorda com este texto e com a Política de Privacidade.',
  sections: [
    {
      heading: '1. Quem oferece o Appetito',
      paragraphs: [
        'O Appetito é oferecido por [PENDENTE: razão social], CNPJ [PENDENTE: CNPJ], com endereço em [PENDENTE: endereço completo]. O canal de contato é [PENDENTE: e-mail de contato].',
        'O Appetito é um software de gestão para restaurantes: cardápio digital, recebimento de pedidos, painel de gestão e ferramentas de atendimento. Ele não é um restaurante, não prepara nem entrega comida e não é parte da relação de consumo entre o restaurante e os clientes dele.',
      ],
    },
    {
      heading: '2. Conta do restaurante',
      paragraphs: [
        'Para usar o Appetito, o restaurante cria uma conta com e-mail e senha e confirma o e-mail pelo link enviado no cadastro. O restaurante é responsável por manter a senha em sigilo e por tudo o que for feito com a conta dele.',
        'Os dados informados no cadastro (nome da loja, documento, telefone e endereço) devem ser verdadeiros e mantidos atualizados. O restaurante responde pela veracidade dessas informações.',
      ],
    },
    {
      heading: '3. Planos, pagamento e cancelamento',
      paragraphs: [
        'O uso do Appetito pode depender de um plano de assinatura, com preço e recursos descritos na tela de planos no momento da contratação. O pagamento da assinatura é processado pelo Mercado Pago, por cartão recorrente automático ou por Pix mensal avulso, sem débito automático no Pix; o Appetito não armazena os dados completos do cartão.',
        'Após o vencimento há tolerância de 7 dias; a falta de pagamento após esse prazo pode suspender o acesso aos recursos do plano até a regularização. O restaurante pode cancelar a assinatura a qualquer momento pelo painel ou pelo canal de contato; o cancelamento vale para os ciclos seguintes e não gera reembolso automático de período já pago, salvo o que a lei determinar.',
        'Preços e recursos dos planos podem mudar. Mudanças que afetem uma assinatura ativa serão avisadas com antecedência razoável antes de valerem para aquela assinatura.',
      ],
    },
    {
      heading: '4. Responsabilidades do restaurante',
      paragraphs: [
        'O restaurante é responsável pelo cardápio que publica (itens, preços, fotos, descrições e disponibilidade), pelo preparo e pela entrega dos pedidos, pelo atendimento aos clientes dele e pelo cumprimento das normas sanitárias, trabalhistas, tributárias e de defesa do consumidor aplicáveis ao negócio dele.',
        'É proibido usar o Appetito para fins ilícitos, para enviar spam, para tentar acessar dados de outros restaurantes ou para prejudicar o funcionamento da plataforma.',
      ],
    },
    {
      heading: '5. Pedidos e pagamentos dos clientes',
      paragraphs: [
        'Os pedidos feitos pelo cardápio digital são registrados na plataforma e o valor final é sempre recalculado no servidor a partir do cardápio vigente, para evitar divergência entre o que o cliente vê e o que é cobrado.',
        'Quando o pagamento online estiver habilitado para a loja, ele é processado por provedor externo (por exemplo, Pix via provedor de pagamentos). A confirmação do pagamento depende desse provedor; o Appetito não marca um pedido como pago sem a confirmação do provedor.',
        'Reembolsos e estornos de pedidos seguem a política do restaurante e as regras do provedor de pagamento utilizado.',
      ],
    },
    {
      heading: '6. O que o Appetito não faz nesta fase',
      paragraphs: [
        'Nesta fase, o Appetito não emite nota fiscal nem documento fiscal eletrônico, e o ponto de venda (PDV) funciona como controle não fiscal de vendas. A emissão fiscal é responsabilidade do restaurante, pelos meios que ele já utiliza, até que esse recurso seja lançado e anunciado na plataforma.',
        'Recursos que dependem de terceiros (por exemplo, integrações com marketplaces e mensageria) dependem de homologação e das regras desses terceiros, e podem ficar indisponíveis ou mudar sem que isso seja falha do Appetito.',
      ],
    },
    {
      heading: '7. Disponibilidade e suporte',
      paragraphs: [
        'Trabalhamos para manter a plataforma disponível, mas podem ocorrer interrupções para manutenção, atualização ou por falhas de infraestrutura e de terceiros. Não garantimos funcionamento ininterrupto nem livre de erros.',
        'O suporte é prestado pelo canal de contato informado na seção 1, em dias úteis, e o prazo de resposta pode variar conforme o plano.',
      ],
    },
    {
      heading: '8. Dados e propriedade intelectual',
      paragraphs: [
        'O cardápio, os preços e os dados de clientes e pedidos do restaurante pertencem ao restaurante. O Appetito usa esses dados apenas para operar a plataforma, conforme a Política de Privacidade.',
        'O software, a marca e os demais elementos da plataforma pertencem ao Appetito ou aos seus licenciadores. Estes termos não transferem nenhum direito de propriedade intelectual ao restaurante.',
      ],
    },
    {
      heading: '9. Limitação de responsabilidade',
      paragraphs: [
        'Na medida permitida pela lei, o Appetito não responde por prejuízos indiretos, lucros cessantes ou danos causados pelo uso indevido da conta, por informações incorretas publicadas pelo restaurante ou por falhas de terceiros fora do nosso controle.',
        'Nada nestes termos afasta direitos que a lei brasileira garanta ao restaurante ou aos clientes dele.',
      ],
    },
    {
      heading: '10. Mudanças nestes termos e encerramento',
      paragraphs: [
        'Estes termos podem ser atualizados. A versão vigente fica publicada nesta página, com número de versão e data. Mudanças relevantes serão avisadas no painel ou por e-mail, e o uso continuado após o aviso significa concordância com a nova versão.',
        'O Appetito pode suspender ou encerrar contas que violem estes termos ou a lei. O restaurante pode encerrar a conta a qualquer momento pelo canal de contato, observadas as obrigações pendentes.',
      ],
    },
    {
      heading: '11. Lei aplicável e foro',
      paragraphs: [
        'Estes termos são regidos pela lei brasileira. Fica eleito o foro de [PENDENTE: comarca/cidade do foro] para resolver disputas, sem prejuízo de foro diverso que a lei imponha.',
      ],
    },
  ],
};

export const PRIVACY_DOCUMENT: LegalDocument = {
  title: 'Política de Privacidade',
  version: PRIVACY_VERSION,
  intro:
    'Esta política explica, em linguagem simples, quais dados pessoais o Appetito coleta, para quê, com quem compartilha e quais são os direitos de quem usa a plataforma: o restaurante que contrata o serviço e o cliente que faz pedidos pelo cardápio digital.',
  sections: [
    {
      heading: '1. Quem trata os dados',
      paragraphs: [
        'O Appetito é oferecido por [PENDENTE: razão social], CNPJ [PENDENTE: CNPJ], endereço [PENDENTE: endereço completo]. Para assuntos de privacidade, o contato é [PENDENTE: e-mail de privacidade / encarregado de dados].',
        'Em relação aos dados dos clientes do restaurante (quem pede pelo cardápio), o restaurante também trata esses dados para atender o pedido, e responde pelo uso que faz deles fora da plataforma.',
      ],
    },
    {
      heading: '2. Quais dados coletamos',
      paragraphs: [
        'Do restaurante: nome da loja, documento (CNPJ ou CPF), telefone/WhatsApp, endereço, e-mail e senha da conta (a senha fica guardada de forma protegida pelo serviço de autenticação, nunca em texto puro), além dos dados que o restaurante cadastra no painel, como cardápio, preços e configurações da loja.',
        'Do cliente que faz pedido: nome, telefone, endereço de entrega quando houver, itens do pedido, observações e forma de pagamento escolhida. Não coletamos nem armazenamos o número completo de cartão de crédito; pagamentos online são processados por provedor externo.',
        'De uso da plataforma: registros técnicos necessários para operar e proteger o serviço, como data e hora de acessos, ações realizadas na conta e dados do navegador/dispositivo.',
      ],
    },
    {
      heading: '3. Para que usamos os dados',
      paragraphs: [
        'Usamos os dados para: criar e manter a conta do restaurante; publicar o cardápio e registrar pedidos; permitir que o restaurante atenda, cobre e entregue os pedidos; processar a assinatura do plano; dar suporte; prevenir fraude e abuso; e cumprir obrigações legais.',
        'Não vendemos dados pessoais. Não usamos os dados dos clientes do restaurante para fazer propaganda de outros restaurantes.',
      ],
    },
    {
      heading: '4. Com quem compartilhamos',
      paragraphs: [
        'Compartilhamos dados apenas com quem é necessário para o serviço funcionar: o restaurante recebe os dados do pedido do cliente dele; provedores de pagamento recebem os dados necessários para processar Pix, cartão e assinaturas; e provedores de infraestrutura (hospedagem e banco de dados) armazenam os dados em nosso nome.',
        'Também podemos compartilhar dados quando a lei ou uma ordem judicial exigir.',
      ],
    },
    {
      heading: '5. Por quanto tempo guardamos',
      paragraphs: [
        'Guardamos os dados enquanto a conta do restaurante estiver ativa e pelo tempo necessário para cumprir obrigações legais e resolver disputas. Encerrada a conta, os dados são excluídos ou anonimizados, exceto os que a lei obrigar a manter.',
      ],
    },
    {
      heading: '6. Direitos de quem é titular dos dados',
      paragraphs: [
        'Conforme a Lei Geral de Proteção de Dados (LGPD), você pode pedir: confirmação de que tratamos seus dados; acesso aos dados; correção de dados incompletos ou errados; exclusão de dados desnecessários ou tratados com o seu consentimento; e informações sobre com quem compartilhamos seus dados.',
        'Para exercer esses direitos, use o contato de privacidade da seção 1. Se você é cliente de um restaurante e quer tratar de um pedido específico, fale também diretamente com o restaurante.',
      ],
    },
    {
      heading: '7. Segurança',
      paragraphs: [
        'Adotamos medidas técnicas e organizacionais para proteger os dados, como controle de acesso por conta, senhas protegidas pelo serviço de autenticação e comunicação criptografada entre o navegador e os nossos servidores. Nenhum sistema é 100% seguro; se ocorrer um incidente relevante com dados pessoais, avisaremos os afetados e a autoridade competente conforme a LGPD.',
      ],
    },
    {
      heading: '8. Cookies e armazenamento no navegador',
      paragraphs: [
        'Usamos cookies e armazenamento local apenas para o funcionamento essencial: manter a sessão de login do painel, guardar o carrinho do cardápio e lembrar preferências da loja. Não usamos cookies de publicidade de terceiros nesta fase.',
      ],
    },
    {
      heading: '9. Crianças e adolescentes',
      paragraphs: [
        'O Appetito é um serviço para restaurantes e para clientes maiores de idade. Não coletamos intencionalmente dados de crianças.',
      ],
    },
    {
      heading: '10. Mudanças nesta política',
      paragraphs: [
        'Esta política pode ser atualizada. A versão vigente fica publicada nesta página, com número de versão e data. Mudanças relevantes serão avisadas no painel ou por e-mail antes de valerem.',
      ],
    },
  ],
};
