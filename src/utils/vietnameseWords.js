// Ngân hàng từ vựng tiếng Việt phong phú cho game Nối Từ Siêu Tốc
// Bao gồm các chủ đề: Tết, Đồ ăn, Động vật, Địa danh, Trường học, Cuộc sống

export const INITIAL_WORD_BANK = [
  // Chủ đề Tết & Mùa Xuân
  'hoa mai', 'mai vàng', 'vàng bạc', 'bạc hà', 'hà nội', 'nội thành', 'thành công', 'công danh',
  'danh vọng', 'vọng cổ', 'cổ truyền', 'truyền thống', 'thống nhất', 'nhất tâm', 'tâm huyết',
  'hoa đào', 'đào tiên', 'tiên cảnh', 'cảnh đẹp', 'đẹp đẽ', 'hoa cúc', 'cúc vạn',
  'bánh chưng', 'chưng cất', 'bánh tét', 'lì xì', 'pháo hoa', 'hoa quả', 'quả ngọt',
  'ngọt ngào', 'mâm cỗ', 'cỗ bàn', 'bàn thờ', 'thờ cúng', 'cúng kiếng', 'giao thừa',
  'thừa thắng', 'thắng lợi', 'lợi ích', 'ích nước', 'nước nhà', 'nhà cửa', 'cửa sổ',
  'sổ sách', 'sách vở', 'vở kịch', 'kịch bản', 'bản sắc', 'sắc xuân', 'xuân về',
  'về quê', 'quê hương', 'hương vị', 'vị ngọt', 'tân xuân', 'xuân sang', 'sang trọng',
  'trọng đại', 'đại cát', 'cát tường', 'tường minh', 'minh mẫn', 'mẫn cán', 'an khang',
  'khang trang', 'trang hoàng', 'hoàng hôn', 'hôn nhân', 'nhân ái', 'ái quốc', 'quốc gia',
  'gia đình', 'đình đám', 'đám cưới', 'cưới hỏi', 'hỏi thăm', 'thăm nom', 'thịnh vượng',
  'vượng phát', 'phát tài', 'tài lộc', 'lộc non', 'non nước', 'nước non', 'bình an',
  'an lành', 'lành mạnh', 'mạnh khỏe', 'khỏe khoắn', 'vạn sự', 'sự nghiệp', 'nghiệp lớn',
  'lớn lao', 'lao động', 'động lực', 'lực lượng', 'đoàn viên', 'viên mãn', 'sum vầy',
  'chúc tết', 'tết đến', 'đến nhà', 'nhà mới', 'mới mẻ', 'câu đối', 'đối đáp', 'đáp án',
  'án ngữ', 'ngữ văn', 'văn minh', 'minh bạch', 'bạch mã', 'mã đáo', 'đáo xuân',
  'xuân phân', 'phân vân', 'vân du', 'du xuân', 'xuân sắc', 'sắc màu', 'màu mỡ',

  // Đồ ăn & Thức uống
  'dưa hấu', 'hấu đỏ', 'đỏ thắm', 'thắm thiết', 'thiết tha', 'mứt gừng', 'gừng cay',
  'cay đắng', 'đắng cay', 'thịt kho', 'kho tộ', 'chả giò', 'giò lụa', 'lụa là',
  'củ kiệu', 'kiệu hoa', 'hạt dưa', 'dưa món', 'món ngon', 'ngon miệng', 'miệng cười',
  'cười nói', 'nói năng', 'năng động', 'trà xanh', 'xanh tươi', 'tươi cười', 'cà phê',
  'phê bình', 'bình minh', 'bánh mì', 'mì tôm', 'tôm hùm', 'hùm xám', 'xám xịt',
  'phở bò', 'bò viên', 'bún chả', 'chả cá', 'cá chép', 'chép bài', 'bài học',
  'bánh cuốn', 'cuốn hút', 'hút bụi', 'bụi bặm', 'bánh xèo', 'xèo xèo', 'bún bò',
  'bò kho', 'kho báu', 'báu vật', 'vật lý', 'lý tưởng', 'tưởng tượng', 'tượng đài',
  'canh chua', 'chua ngọt', 'ngọt lịm', 'kem tươi', 'tươi tắn', 'tắn mẫn', 'nước mía',
  'mía lau', 'lau chùi', 'chùi rửa', 'rửa tay', 'tay nghề', 'nghề nghiệp',

  // Động vật
  'con dê', 'dê núi', 'núi rừng', 'rừng xanh', 'con mèo', 'mèo mướp', 'con gà',
  'gà trống', 'trống đồng', 'đồng bằng', 'bằng phẳng', 'cá vàng', 'vàng óng',
  'chim én', 'én nhỏ', 'nhỏ nhắn', 'nhắn tin', 'tin vui', 'vui vẻ', 'vẻ vang',
  'rồng bay', 'bay cao', 'cao quý', 'quý giá', 'giá trị', 'trị giá', 'hổ báo',
  'báo xuân', 'xuân thì', 'thì thầm', 'thầm kín', 'kín đáo', 'đáo để',
  'voi rừng', 'rừng rậm', 'rậm rạp', 'bướm hoa', 'hoa lan', 'lan tỏa', 'tỏa sáng',
  'sáng tạo', 'tạo hóa', 'hóa học', 'học tập', 'tập thể', 'thể thao', 'thao trường',

  // Địa danh & Thiên nhiên
  'sài gòn', 'gòn bông', 'đà lạt', 'lạt mềm', 'mềm mại', 'hội an', 'an giang',
  'giang sơn', 'sơn thủy', 'thủy chung', 'chung thủy', 'huế mộng', 'mộng mơ',
  'mơ ước', 'ước mơ', 'hạ long', 'long lanh', 'lanh lợi', 'nha trang', 'trang điểm',
  'điểm tựa', 'tựa lưng', 'lưng chừng', 'chừng mực', 'mực tím', 'tím biếc',
  'sông hồng', 'hồng hào', 'hào phóng', 'phóng khoáng', 'biển cả', 'cả nước',
  'phú quốc', 'quốc tế', 'tế nhị', 'nhị hoa', 'hoa hậu', 'hậu phương', 'phương nam',
  'nam bộ', 'bộ đội', 'đội ngũ', 'ngũ sắc', 'sắc nét', 'nét đẹp', 'đẹp mắt',
  'biển xanh', 'xanh biếc', 'biếc xanh', 'mây trắng', 'trắng tinh', 'tinh khôi',

  // Trường học & Cuộc sống
  'học sinh', 'sinh viên', 'viên ngọc', 'ngọc ngà', 'ngà voi', 'thầy cô', 'cô giáo',
  'giáo viên', 'bút chì', 'chì màu', 'màu sắc', 'sắc đẹp', 'đẹp trời', 'trời xanh',
  'bạn bè', 'bè bạn', 'bạn thân', 'thân thiện', 'thiện chí', 'chí hướng', 'hướng dương',
  'dương cầm', 'cầm tay', 'tay áo', 'áo dài', 'dài lâu', 'lâu đài', 'đài hoa',
  'niềm vui', 'vui chơi', 'chơi xuân', 'may mắn', 'mắn đẻ', 'hạnh phúc', 'phúc đức',
  'đức độ', 'độ lượng', 'lượng thứ', 'thứ tha', 'tha hương', 'hương hoa', 'hoa hồng',
  'hồng phúc', 'tự hào', 'hào hoa', 'hoa sen', 'sen hồng', 'đèn lồng', 'lồng đèn',
  'đèn ông', 'ông đồ', 'đồ chơi', 'chơi chữ', 'chữ viết', 'viết văn', 'văn hóa',
  'hóa thân', 'thân thương', 'thương yêu', 'yêu đời', 'đời sống', 'sống động',
  'khởi đầu', 'đầu xuân', 'xuân mới', 'mới tinh', 'tinh thần', 'thần tài', 'tài hoa',
  'hoa lệ', 'lệ phí', 'phí tổn', 'tổn thất', 'thất bại', 'bại trận', 'trận đấu',
  'đấu trí', 'trí tuệ', 'tuệ nhãn', 'nhãn hiệu', 'hiệu quả', 'quả cảm', 'cảm xúc',
];

export function normalizeVietnamese(text) {
  return String(text || '')
    .normalize('NFC')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function getSyllables(phrase) {
  const clean = normalizeVietnamese(phrase);
  if (!clean) return [];
  return clean.split(' ').filter(Boolean);
}

export function validateWordChain(prevPhrase, nextPhrase, usedSet, customBankSet) {
  const cleanNext = normalizeVietnamese(nextPhrase);
  const nextParts = getSyllables(cleanNext);

  if (nextParts.length < 2) {
    return { ok: false, reason: 'Vui lòng nhập cụm từ tiếng Việt có ít nhất 2 tiếng (VD: "mai vàng").' };
  }

  if (!/^[\p{L}\s]+$/u.test(cleanNext)) {
    return { ok: false, reason: 'Từ chỉ được chứa chữ cái tiếng Việt, không chứa số hoặc ký tự đặc biệt.' };
  }

  if (usedSet.has(cleanNext)) {
    return { ok: false, reason: `Từ "${cleanNext}" đã được sử dụng trong trận này!` };
  }

  const prevParts = getSyllables(prevPhrase);
  const expectedFirst = prevParts[prevParts.length - 1];
  const actualFirst = nextParts[0];

  if (actualFirst !== expectedFirst) {
    return {
      ok: false,
      reason: `Tiếng đầu phải là "${expectedFirst}" (bạn nhập "${actualFirst}").`,
    };
  }

  const inBank = customBankSet.has(cleanNext);
  return { ok: true, normalized: cleanNext, inBank };
}

export function findHintWord(currentPhrase, usedSet, bankSet) {
  const parts = getSyllables(currentPhrase);
  const targetFirst = parts[parts.length - 1];
  if (!targetFirst) return null;

  for (const w of bankSet) {
    if (usedSet.has(w)) continue;
    const wParts = getSyllables(w);
    if (wParts[0] === targetFirst) {
      return w;
    }
  }
  return null;
}
