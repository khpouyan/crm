/**
 * نرمال‌سازی متن فارسی برای جستجوی دقیق و فازی
 */
export function normalizePersianText(input: string): string {
  return input
    .trim()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/ة/g, "ه")
    .replace(/[\u200c\u200b]/g, " ") // تبدیل نیم‌فاصله به فاصله
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/^(خانم|آقای|اقای|دکتر|مهندس|سرکار خانم|جناب آقای)\s+/i, "")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

/**
 * محاسبه فاصله Levenshtein بین دو رشته
 */
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(0)
  );

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

/**
 * امتیاز شباهت بین 0 تا 1 (ترکیب شباهت کل رشته و کلمات)
 */
export function similarityScore(queryRaw: string, targetRaw: string): number {
  const q = normalizePersianText(queryRaw);
  const t = normalizePersianText(targetRaw);
  if (!q || !t) return 0;
  if (q === t) return 1;
  if (t.includes(q)) return 0.92;

  const maxLen = Math.max(q.length, t.length);
  const fullScore = 1 - levenshtein(q, t) / maxLen;

  const qTokens = q.split(" ").filter(Boolean);
  const tTokens = t.split(" ").filter(Boolean);
  if (qTokens.length === 0 || tTokens.length === 0) return fullScore;

  let tokenSum = 0;
  for (const qt of qTokens) {
    let bestToken = 0;
    for (const tt of tTokens) {
      if (tt === qt) {
        bestToken = 1;
        break;
      }
      if (tt.includes(qt) || qt.includes(tt)) {
        bestToken = Math.max(bestToken, 0.85);
      } else {
        const dist = levenshtein(qt, tt);
        const s = 1 - dist / Math.max(qt.length, tt.length);
        bestToken = Math.max(bestToken, s);
      }
    }
    tokenSum += bestToken;
  }

  const tokenScore = tokenSum / qTokens.length;
  return Math.max(fullScore, tokenScore);
}

/**
 * پیدا کردن بهترین موارد مشابه از یک لیست
 */
export function findBestMatches<T>(
  query: string,
  items: T[],
  getText: (item: T) => string,
  threshold = 0.55,
  limit = 5
): Array<{ item: T; score: number }> {
  return items
    .map((item) => ({
      item,
      score: similarityScore(query, getText(item)),
    }))
    .filter((entry) => entry.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
