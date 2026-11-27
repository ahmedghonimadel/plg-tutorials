# فيديوهات شرح منصة P.L Girls

فيديوهات قصيرة من غير صوت، الكلام مكتوب جنب كل خطوة. المعرض: https://ahmedghonimadel.github.io/plg-tutorials/

- `videos.json`: القايمة اللي المنصة بتقراها (role, slug, title, description, seconds, video, poster).
- كل فيديو: `<role>/<slug>.mp4` (720p) والصورة `<role>/<slug>.jpg`.
- التحديث: `node build.mjs` بعد ما الفيديوهات تتعمل في `Downloads\plg-tutorials`، وبعدين commit و push.
