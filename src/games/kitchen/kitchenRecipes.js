// Hệ thống dữ liệu công thức 6 món ăn Tết Việt Nam cho Tết Kitchen Battle

export const INGREDIENTS = {
  la_dong: { id: 'la_dong', name: 'Lá dong', icon: '🌿', color: 0x15803d },
  la_chuoi: { id: 'la_chuoi', name: 'Lá chuối', icon: '🍃', color: 0x22c55e },
  gao_nep: { id: 'gao_nep', name: 'Gạo nếp', icon: '🍚', color: 0xf8fafc },
  thit_heo: { id: 'thit_heo', name: 'Thịt heo', icon: '🥩', color: 0xef4444 },
  dau_xanh: { id: 'dau_xanh', name: 'Đậu xanh', icon: '🟡', color: 0xfacc15 },
  banh_trang: { id: 'banh_trang', name: 'Bánh tráng', icon: '🫓', color: 0xfef3c7 },
  mien_moc_nhi: { id: 'mien_moc_nhi', name: 'Miến mộc nhĩ', icon: '🍄', color: 0x78350f },
  trung_vit: { id: 'trung_vit', name: 'Trứng vịt', icon: '🥚', color: 0xfde68a },
  cu_kieu: { id: 'cu_kieu', name: 'Củ kiệu', icon: '🧅', color: 0xfecdd3 },
  ca_rot: { id: 'ca_rot', name: 'Cà rốt', icon: '🥕', color: 0xf97316 },
  tom_tuoi: { id: 'tom_tuoi', name: 'Tôm tươi', icon: '🦐', color: 0xfb7185 },
  rau_song: { id: 'rau_song', name: 'Rau sống', icon: '🥬', color: 0x4ade80 },
};

export const RECIPE_STATION_TYPES = {
  CHOPPING_BOARD: 'chopping_board',
  COOKING_POT: 'cooking_pot',
  FRYING_PAN: 'frying_pan',
  SERVING_PLATE: 'serving_plate',
  DELIVERY_COUNTER: 'delivery_counter',
};

export const RECIPES = [
  {
    id: 'banh_chung',
    name: 'Bánh Chưng',
    icon: '🟩',
    ingredients: ['la_dong', 'gao_nep', 'dau_xanh', 'thit_heo'],
    steps: [
      { action: 'chop', ingredient: 'thit_heo', station: RECIPE_STATION_TYPES.CHOPPING_BOARD, label: 'Thái thịt heo' },
      { action: 'combine', ingredients: ['la_dong', 'gao_nep', 'dau_xanh', 'thit_heo'], station: RECIPE_STATION_TYPES.COOKING_POT, label: 'Gói & cho vào nồi' },
      { action: 'cook', station: RECIPE_STATION_TYPES.COOKING_POT, label: 'Luộc bánh chưng' },
      { action: 'plate', station: RECIPE_STATION_TYPES.SERVING_PLATE, label: 'Xếp ra đĩa' },
      { action: 'deliver', station: RECIPE_STATION_TYPES.DELIVERY_COUNTER, label: 'Giao món' },
    ],
    stations: [RECIPE_STATION_TYPES.CHOPPING_BOARD, RECIPE_STATION_TYPES.COOKING_POT, RECIPE_STATION_TYPES.SERVING_PLATE, RECIPE_STATION_TYPES.DELIVERY_COUNTER],
    prepTimeSec: 3.5,
    cookTimeSec: 8.0,
    burnTimeSec: 14.0,
    basePoints: 150,
  },
  {
    id: 'banh_tet',
    name: 'Bánh Tét',
    icon: '🎋',
    ingredients: ['la_chuoi', 'gao_nep', 'dau_xanh', 'thit_heo'],
    steps: [
      { action: 'chop', ingredient: 'thit_heo', station: RECIPE_STATION_TYPES.CHOPPING_BOARD, label: 'Thái thịt nhân' },
      { action: 'combine', ingredients: ['la_chuoi', 'gao_nep', 'dau_xanh', 'thit_heo'], station: RECIPE_STATION_TYPES.COOKING_POT, label: 'Cuốn lá & cho vào nồi' },
      { action: 'cook', station: RECIPE_STATION_TYPES.COOKING_POT, label: 'Luộc bánh tét' },
      { action: 'plate', station: RECIPE_STATION_TYPES.SERVING_PLATE, label: 'Cắt khoanh ra đĩa' },
      { action: 'deliver', station: RECIPE_STATION_TYPES.DELIVERY_COUNTER, label: 'Giao món' },
    ],
    stations: [RECIPE_STATION_TYPES.CHOPPING_BOARD, RECIPE_STATION_TYPES.COOKING_POT, RECIPE_STATION_TYPES.SERVING_PLATE, RECIPE_STATION_TYPES.DELIVERY_COUNTER],
    prepTimeSec: 3.5,
    cookTimeSec: 7.5,
    burnTimeSec: 13.5,
    basePoints: 145,
  },
  {
    id: 'nem_ran',
    name: 'Nem Rán',
    icon: '🥟',
    ingredients: ['banh_trang', 'thit_heo', 'mien_moc_nhi'],
    steps: [
      { action: 'chop', ingredient: 'thit_heo', station: RECIPE_STATION_TYPES.CHOPPING_BOARD, label: 'Băm thịt heo' },
      { action: 'chop', ingredient: 'mien_moc_nhi', station: RECIPE_STATION_TYPES.CHOPPING_BOARD, label: 'Thái miến mộc nhĩ' },
      { action: 'combine', ingredients: ['banh_trang', 'thit_heo', 'mien_moc_nhi'], station: RECIPE_STATION_TYPES.FRYING_PAN, label: 'Cuốn nem & cho vào chảo' },
      { action: 'cook', station: RECIPE_STATION_TYPES.FRYING_PAN, label: 'Chiên vàng giòn' },
      { action: 'plate', station: RECIPE_STATION_TYPES.SERVING_PLATE, label: 'Bày ra đĩa' },
      { action: 'deliver', station: RECIPE_STATION_TYPES.DELIVERY_COUNTER, label: 'Giao món' },
    ],
    stations: [RECIPE_STATION_TYPES.CHOPPING_BOARD, RECIPE_STATION_TYPES.FRYING_PAN, RECIPE_STATION_TYPES.SERVING_PLATE, RECIPE_STATION_TYPES.DELIVERY_COUNTER],
    prepTimeSec: 4.0,
    cookTimeSec: 6.5,
    burnTimeSec: 11.5,
    basePoints: 140,
  },
  {
    id: 'thit_kho_tau',
    name: 'Thịt Kho Tàu',
    icon: '🍖',
    ingredients: ['thit_heo', 'trung_vit'],
    steps: [
      { action: 'chop', ingredient: 'thit_heo', station: RECIPE_STATION_TYPES.CHOPPING_BOARD, label: 'Thái thịt ba chỉ' },
      { action: 'combine', ingredients: ['thit_heo', 'trung_vit'], station: RECIPE_STATION_TYPES.COOKING_POT, label: 'Cho thịt & trứng vào nồi' },
      { action: 'cook', station: RECIPE_STATION_TYPES.COOKING_POT, label: 'Kho liu riu' },
      { action: 'plate', station: RECIPE_STATION_TYPES.SERVING_PLATE, label: 'Múc ra đĩa' },
      { action: 'deliver', station: RECIPE_STATION_TYPES.DELIVERY_COUNTER, label: 'Giao món' },
    ],
    stations: [RECIPE_STATION_TYPES.CHOPPING_BOARD, RECIPE_STATION_TYPES.COOKING_POT, RECIPE_STATION_TYPES.SERVING_PLATE, RECIPE_STATION_TYPES.DELIVERY_COUNTER],
    prepTimeSec: 2.5,
    cookTimeSec: 7.0,
    burnTimeSec: 12.5,
    basePoints: 125,
  },
  {
    id: 'dua_mon',
    name: 'Dưa Món',
    icon: '🥗',
    ingredients: ['cu_kieu', 'ca_rot'],
    steps: [
      { action: 'chop', ingredient: 'cu_kieu', station: RECIPE_STATION_TYPES.CHOPPING_BOARD, label: 'Làm sạch củ kiệu' },
      { action: 'chop', ingredient: 'ca_rot', station: RECIPE_STATION_TYPES.CHOPPING_BOARD, label: 'Tỉa hoa cà rốt' },
      { action: 'plate', station: RECIPE_STATION_TYPES.SERVING_PLATE, label: 'Trộn dưa món ra đĩa' },
      { action: 'deliver', station: RECIPE_STATION_TYPES.DELIVERY_COUNTER, label: 'Giao món' },
    ],
    stations: [RECIPE_STATION_TYPES.CHOPPING_BOARD, RECIPE_STATION_TYPES.SERVING_PLATE, RECIPE_STATION_TYPES.DELIVERY_COUNTER],
    prepTimeSec: 3.0,
    cookTimeSec: 0,
    burnTimeSec: 0,
    basePoints: 100,
  },
  {
    id: 'goi_cuon',
    name: 'Gỏi Cuốn',
    icon: '🌯',
    ingredients: ['banh_trang', 'tom_tuoi', 'rau_song'],
    steps: [
      { action: 'cook', ingredient: 'tom_tuoi', station: RECIPE_STATION_TYPES.COOKING_POT, label: 'Luộc tôm tươi' },
      { action: 'chop', ingredient: 'rau_song', station: RECIPE_STATION_TYPES.CHOPPING_BOARD, label: 'Rửa & cắt rau sống' },
      { action: 'combine', ingredients: ['banh_trang', 'tom_tuoi', 'rau_song'], station: RECIPE_STATION_TYPES.CHOPPING_BOARD, label: 'Cuốn gỏi trên thớt' },
      { action: 'plate', station: RECIPE_STATION_TYPES.SERVING_PLATE, label: 'Xếp ra đĩa' },
      { action: 'deliver', station: RECIPE_STATION_TYPES.DELIVERY_COUNTER, label: 'Giao món' },
    ],
    stations: [RECIPE_STATION_TYPES.COOKING_POT, RECIPE_STATION_TYPES.CHOPPING_BOARD, RECIPE_STATION_TYPES.SERVING_PLATE, RECIPE_STATION_TYPES.DELIVERY_COUNTER],
    prepTimeSec: 3.0,
    cookTimeSec: 4.5,
    burnTimeSec: 9.5,
    basePoints: 130,
  },
];

const RECIPE_MAP = new Map(RECIPES.map((r) => [r.id, r]));

export function getAllRecipes() {
  return RECIPES;
}

export function getRecipeById(recipeId) {
  return RECIPE_MAP.get(recipeId) || null;
}

export function getRecipeStep(recipeId, stepIndex) {
  const recipe = getRecipeById(recipeId);
  if (!recipe || stepIndex < 0 || stepIndex >= recipe.steps.length) return null;
  return recipe.steps[stepIndex];
}

export function validateRecipe(recipe) {
  if (!recipe || !recipe.id || !recipe.name) {
    return { valid: false, reason: 'Thiếu ID hoặc tên món ăn.' };
  }
  if (!Array.isArray(recipe.ingredients) || recipe.ingredients.length === 0) {
    return { valid: false, reason: 'Danh sách nguyên liệu trống.' };
  }
  for (const ing of recipe.ingredients) {
    if (!INGREDIENTS[ing]) {
      return { valid: false, reason: `Nguyên liệu "${ing}" không tồn tại.` };
    }
  }
  if (!Array.isArray(recipe.steps) || recipe.steps.length < 2) {
    return { valid: false, reason: 'Công thức phải có ít nhất 2 bước chế biến.' };
  }
  if (recipe.cookTimeSec > 0 && recipe.burnTimeSec <= recipe.cookTimeSec) {
    return { valid: false, reason: 'Thời gian cháy phải lớn hơn thời gian nấu.' };
  }
  if (typeof recipe.basePoints !== 'number' || recipe.basePoints <= 0) {
    return { valid: false, reason: 'Điểm thưởng phải lớn hơn 0.' };
  }
  return { valid: true };
}
