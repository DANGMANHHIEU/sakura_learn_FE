export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

export const formatVnd = (n: number) => new Intl.NumberFormat('vi-VN').format(n) + 'đ';
