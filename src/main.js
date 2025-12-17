const API_BASE = import.meta.env.VITE_API_BASE;


const saveButton = document.getElementById("save");
const arLinkTag = document.getElementById("arLink");

saveButton.addEventListener("click", uploadData);

async function uploadData() {
  const image = document.getElementById("imageInput").files[0];
  const text = document.getElementById("textInput").value.trim();

  if (!text) {
    alert("Prompt is required");
    return;
  }

  // 🔄 Reset previous state
  arLinkTag.style.display = "none";
  arLinkTag.href = "#";
  arLinkTag.innerText = "";

  // ⏳ Loading state
  saveButton.disabled = true;
  saveButton.innerText = "Generating...";

  const formData = new FormData();
  formData.append("image", image);
  formData.append("prompt", text);

  try {
    const res = await fetch(`${API_BASE}/api/artifacts/create`, {
      method: "POST",
      body: formData
    });

    if (!res.ok) {
      throw new Error("Server error");
    }

    const result = await res.json();

    // ✅ Success
    arLinkTag.href = result.link;
    arLinkTag.innerText = result.link;
    arLinkTag.style.display = "block";

    alert("🎉 AR Link generated successfully!");

  } catch (err) {
    console.error(err);
    alert("❌ Internal error. Please try again.");
  } finally {
    // 🔁 Restore button
    saveButton.disabled = false;
    saveButton.innerText = "Generate AR Link";
  }
}
