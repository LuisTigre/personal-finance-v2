/**
 * Emojis for a money app, grouped the way spending is grouped, with search
 * words in English and Portuguese. The full emoji list only knows official
 * English names ("wireless", not "internet"), so these words make the
 * everyday ones findable and these groups come first in the picker.
 */
export interface FinanceEmoji {
  emoji: string;
  words: string[];
}

export interface FinanceEmojiGroup {
  label: string;
  items: FinanceEmoji[];
}

const e = (emoji: string, ...words: string[]): FinanceEmoji => ({ emoji, words });

export const FINANCE_EMOJI_GROUPS: FinanceEmojiGroup[] = [
  {
    label: 'Home & bills',
    items: [
      e('🏠', 'home', 'house', 'rent', 'mortgage', 'casa', 'renda', 'aluguel', 'aluguer', 'hipoteca', 'habitação'),
      e('🏢', 'apartment', 'building', 'condo', 'apartamento', 'condomínio', 'prédio'),
      e('🔑', 'rent', 'key', 'deposit', 'renda', 'caução', 'chave'),
      e('💡', 'electricity', 'power', 'energy', 'light', 'luz', 'eletricidade', 'energia'),
      e('🔌', 'electricity', 'power', 'utilities', 'eletricidade', 'energia'),
      e('🔥', 'gas', 'heating', 'gás', 'aquecimento'),
      e('💧', 'water', 'água'),
      e('🛜', 'internet', 'wifi', 'wi-fi', 'broadband', 'router', 'net', 'fibra'),
      e('🌐', 'internet', 'web', 'online', 'domain', 'hosting', 'domínio'),
      e('📶', 'internet', 'mobile data', 'signal', 'dados', 'rede'),
      e('📱', 'phone', 'mobile', 'cell', 'telemóvel', 'telefone', 'celular'),
      e('📞', 'phone', 'landline', 'telefone', 'fixo'),
      e('📺', 'tv', 'television', 'cable', 'televisão'),
      e('🛋️', 'furniture', 'sofa', 'móveis', 'mobília'),
      e('🧹', 'cleaning', 'housekeeping', 'limpeza'),
      e('🧺', 'laundry', 'lavandaria', 'lavanderia', 'roupa'),
      e('🔧', 'repair', 'maintenance', 'reparação', 'manutenção', 'obras'),
      e('🗑️', 'trash', 'waste', 'lixo', 'resíduos'),
    ],
  },
  {
    label: 'Food & drink',
    items: [
      e('🛒', 'groceries', 'supermarket', 'shopping', 'supermercado', 'mercearia', 'compras'),
      e('🍴', 'food', 'eating', 'meals', 'comida', 'alimentação', 'refeições'),
      e('🥘', 'food', 'cooking', 'home food', 'comida', 'cozinhar'),
      e('🥗', 'healthy food', 'salad', 'lunch', 'salada', 'almoço'),
      e('🛵', 'delivery', 'takeaway', 'take away', 'courier', 'food delivery', 'glovo', 'wolt', 'uber eats', 'bolt food', 'pyszne', 'entrega', 'estafeta', 'kurier'),
      e('🍔', 'fast food', 'burger', 'food', 'comida'),
      e('🍽️', 'restaurant', 'dining', 'dinner', 'restaurante', 'jantar'),
      e('🍕', 'pizza', 'takeaway', 'delivery', 'entrega'),
      e('🥡', 'takeaway', 'delivery', 'take away', 'entrega', 'takeaway'),
      e('☕', 'coffee', 'cafe', 'café'),
      e('🥐', 'bakery', 'breakfast', 'padaria', 'pequeno-almoço'),
      e('🍺', 'bar', 'beer', 'drinks', 'cerveja', 'bebidas'),
      e('🍷', 'wine', 'drinks', 'vinho'),
      e('🍎', 'fruit', 'healthy food', 'fruta'),
      e('🥩', 'butcher', 'meat', 'talho', 'carne'),
      e('🍬', 'snacks', 'sweets', 'doces', 'lanches'),
    ],
  },
  {
    label: 'Transport',
    items: [
      e('🚗', 'car', 'auto', 'carro', 'automóvel'),
      e('⛽', 'fuel', 'gas', 'petrol', 'combustível', 'gasolina', 'gasóleo'),
      e('🅿️', 'parking', 'estacionamento'),
      e('🚕', 'taxi', 'uber', 'bolt', 'ride', 'táxi'),
      e('🚌', 'bus', 'public transport', 'autocarro', 'ônibus', 'transporte'),
      e('🚆', 'train', 'rail', 'comboio', 'trem'),
      e('🚇', 'metro', 'subway', 'metropolitano'),
      e('🚲', 'bike', 'bicycle', 'bicicleta'),
      e('🛴', 'scooter', 'trotinete', 'patinete'),
      e('✈️', 'flight', 'travel', 'plane', 'voo', 'avião', 'viagem'),
      e('🛞', 'tires', 'car service', 'pneus', 'oficina'),
      e('🧾', 'toll', 'portagem', 'pedágio', 'receipt', 'recibo'),
    ],
  },
  {
    label: 'Health',
    items: [
      e('💊', 'pharmacy', 'medicine', 'drugs', 'farmácia', 'medicamentos'),
      e('🏥', 'hospital', 'clinic', 'health', 'saúde', 'clínica'),
      e('🩺', 'doctor', 'medical', 'médico', 'consulta'),
      e('🦷', 'dentist', 'dental', 'dentista'),
      e('👓', 'glasses', 'optician', 'óculos', 'ótica'),
      e('🏋️', 'gym', 'fitness', 'workout', 'ginásio', 'academia'),
      e('🧘', 'yoga', 'wellness', 'bem-estar'),
      e('💆', 'spa', 'massage', 'massagem'),
      e('💇', 'haircut', 'hairdresser', 'barber', 'cabeleireiro', 'barbeiro'),
      e('🧴', 'personal care', 'cosmetics', 'higiene', 'cosméticos'),
    ],
  },
  {
    label: 'Subscriptions & tech',
    items: [
      e('🔁', 'subscription', 'recurring', 'subscrição', 'assinatura', 'mensalidade'),
      e('🎬', 'streaming', 'netflix', 'movies', 'filmes', 'cinema'),
      e('🎵', 'music', 'spotify', 'música'),
      e('☁️', 'cloud', 'storage', 'icloud', 'nuvem'),
      e('💻', 'computer', 'laptop', 'software', 'computador', 'portátil'),
      e('🖥️', 'desktop', 'computer', 'computador'),
      e('🎮', 'games', 'gaming', 'jogos'),
      e('📰', 'news', 'newspaper', 'magazine', 'notícias', 'jornal', 'revista'),
      e('🤖', 'ai', 'chatgpt', 'claude', 'ia'),
      e('🎧', 'audio', 'headphones', 'audiobooks', 'podcast'),
    ],
  },
  {
    label: 'Shopping',
    items: [
      e('🛍️', 'shopping', 'compras', 'loja'),
      e('👕', 'clothes', 'clothing', 'roupa', 'vestuário'),
      e('👟', 'shoes', 'sneakers', 'sapatos', 'calçado', 'ténis'),
      e('📦', 'online shopping', 'amazon', 'package', 'parcel', 'courier', 'inpost', 'allegro', 'encomenda', 'pacote', 'kurier'),
      e('🚚', 'courier', 'shipping', 'delivery', 'moving', 'portes', 'envio', 'mudança', 'kurier'),
      e('🎁', 'gift', 'present', 'presente', 'prenda'),
      e('💄', 'beauty', 'makeup', 'beleza', 'maquilhagem'),
      e('📚', 'books', 'livros'),
      e('🧸', 'toys', 'brinquedos'),
      e('🔨', 'hardware', 'diy', 'tools', 'bricolage', 'ferramentas'),
      e('🌱', 'garden', 'plants', 'jardim', 'plantas'),
    ],
  },
  {
    label: 'Fun & travel',
    items: [
      e('🏖️', 'vacation', 'holiday', 'beach', 'férias', 'praia'),
      e('🏨', 'hotel', 'accommodation', 'airbnb', 'alojamento'),
      e('🧳', 'travel', 'luggage', 'trip', 'viagem', 'mala'),
      e('🎟️', 'tickets', 'events', 'concert', 'bilhetes', 'ingressos', 'eventos'),
      e('🎉', 'party', 'celebration', 'festa'),
      e('🎨', 'hobby', 'art', 'arte', 'passatempo'),
      e('⚽', 'sports', 'football', 'desporto', 'futebol'),
      e('🎸', 'music', 'instrument', 'música'),
      e('📷', 'photography', 'camera', 'fotografia'),
    ],
  },
  {
    label: 'Family & pets',
    items: [
      e('👶', 'baby', 'childcare', 'bebé', 'bebê', 'creche'),
      e('🧒', 'kids', 'children', 'crianças', 'filhos'),
      e('🎓', 'education', 'school', 'tuition', 'university', 'educação', 'escola', 'propinas', 'universidade'),
      e('✏️', 'school supplies', 'material escolar'),
      e('🐶', 'dog', 'pet', 'cão', 'cachorro', 'animal'),
      e('🐱', 'cat', 'pet', 'gato', 'animal'),
      e('🐾', 'pets', 'vet', 'animais', 'veterinário'),
      e('❤️', 'donation', 'charity', 'doação', 'caridade', 'love'),
    ],
  },
  {
    label: 'Money & work',
    items: [
      e('💰', 'salary', 'income', 'savings', 'salário', 'ordenado', 'rendimento', 'poupança'),
      e('💼', 'work', 'business', 'job', 'trabalho', 'empresa', 'emprego'),
      e('💵', 'cash', 'money', 'dinheiro', 'numerário'),
      e('💳', 'card', 'credit card', 'cartão', 'crédito'),
      e('🏦', 'bank', 'fees', 'loan', 'banco', 'comissões', 'empréstimo'),
      e('📈', 'investments', 'stocks', 'investimentos', 'ações'),
      e('🪙', 'crypto', 'bitcoin', 'coins', 'cripto', 'moedas'),
      e('🐷', 'savings', 'piggy bank', 'poupança', 'mealheiro'),
      e('🛡️', 'insurance', 'seguro', 'seguros'),
      e('🏛️', 'tax', 'taxes', 'government', 'impostos', 'finanças', 'irs'),
      e('📄', 'invoice', 'bill', 'contract', 'fatura', 'conta', 'contrato'),
      e('💸', 'transfer', 'payment', 'sent money', 'transferência', 'pagamento'),
      e('↔️', 'transfer', 'between accounts', 'own transfer', 'transferência', 'entre contas'),
      e('🏧', 'atm', 'cash withdrawal', 'levantamento', 'multibanco', 'saque'),
      e('🔄', 'refund', 'reembolso', 'devolução'),
      e('🎯', 'goal', 'target', 'objetivo', 'meta'),
      e('🗂️', 'other', 'misc', 'miscellaneous', 'outros', 'diversos', 'vários'),
      e('❓', 'other', 'unknown', 'uncategorized', 'outros', 'sem categoria'),
    ],
  },
];

/** Lower case, no accents: "Salário" and "salario" match the same. */
export function foldText(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Finance emojis whose words match every token of the query, in group order. */
export function searchFinanceEmojis(query: string): FinanceEmoji[] {
  const tokens = foldText(query).replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean);
  if (tokens.length === 0) return [];
  const seen = new Set<string>();
  const out: FinanceEmoji[] = [];
  for (const group of FINANCE_EMOJI_GROUPS) {
    for (const item of group.items) {
      if (seen.has(item.emoji)) continue;
      // Match from the start of a word, so "renda" does not find "prenda".
      const haystack = ` ${foldText(`${item.words.join(' ')} ${group.label}`).replace(/[^a-z0-9]+/g, ' ')}`;
      if (tokens.every((t) => haystack.includes(` ${t}`))) {
        seen.add(item.emoji);
        out.push(item);
      }
    }
  }
  return out;
}
