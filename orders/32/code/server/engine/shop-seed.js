export function seedShop() {
  return {
    settings: {
      name: '陶仙居鱼籽炸酱面',
      branch: '智民里店',
      packingFee: 1,
      pin: '2468',
      hours: '10:30–20:30'
    },
    menu: {
      version: 1,
      updatedAt: new Date().toISOString(),
      categories: [
        { id: 'noodle', name: '面' },
        { id: 'side', name: '小菜' },
        { id: 'drink', name: '喝的' }
      ],
      items: [
        { id: 'yz_big', cat: 'noodle', name: '鱼籽炸酱面（大碗）', price: 18, soldOut: false, note: '酱偏咸，面偏硬', spicy: false, tags: ['招牌', '面'] },
        { id: 'yz_small', cat: 'noodle', name: '鱼籽炸酱面（小碗）', price: 15, soldOut: false, note: '', spicy: false, tags: ['面'] },
        { id: 'beef', cat: 'noodle', name: '牛肉炸酱面', price: 22, soldOut: false, note: '牛肉粒炖得软', spicy: false, tags: ['面'] },
        { id: 'tomato', cat: 'noodle', name: '番茄鸡蛋面', price: 14, soldOut: false, note: '', spicy: false, tags: ['面'] },
        { id: 'sour', cat: 'noodle', name: '酸辣粉', price: 12, soldOut: false, note: '真的辣', spicy: true, tags: ['面'] },
        { id: 'cucumber', cat: 'side', name: '凉拌黄瓜', price: 6, soldOut: false, note: '现拍蒜', spicy: false, tags: [] },
        { id: 'egg', cat: 'side', name: '卤蛋', price: 3, soldOut: false, note: '', spicy: false, tags: ['加料'] },
        { id: 'tofu', cat: 'side', name: '卤豆干', price: 5, soldOut: false, note: '', spicy: false, tags: [] },
        { id: 'plum', cat: 'drink', name: '冰镇酸梅汤', price: 5, soldOut: false, note: '', spicy: false, tags: [] },
        { id: 'soy', cat: 'drink', name: '豆浆', price: 3, soldOut: false, note: '热的', spicy: false, tags: [] }
      ]
    },
    orders: [],
    counter: 0
  };
}
