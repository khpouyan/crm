
const apiKey = process.env.KAVENEGAR_API_KEY || "6344505467776F7462686931646276792F4D4C436A5358425777676257574D527764466F7964466D4650633D";
const id = "1596725";
(async () => {
  const getRes = await fetch(`https://api.kavenegar.com/v1/${apiKey}/verify/deletetemplate.json?id=${id}`);
  console.log("GET status:", getRes.status);
  console.log("GET body:", await getRes.text());

  const postRes = await fetch(`https://api.kavenegar.com/v1/${apiKey}/verify/deletetemplate.json`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `id=${id}`,
  });
  console.log("POST status:", postRes.status);
  console.log("POST body:", await postRes.text());
})();
