const API_BASE = "http://192.168.1.42:5000";

const saveButton = document.getElementById("save");
const arLinkTag = document.getElementById("arLink");

saveButton.addEventListener("click", uploadData);

async function uploadData() {
  const image = document.getElementById("imageInput").files[0];
  const text = document.getElementById("textInput").value.trim();

  if (!image || !text) {
    alert("Image and text are required");
    return;
  }

  const formData = new FormData();
  formData.append("image", image);
  formData.append("text", text);

  try {
    const res = await fetch(`${API_BASE}/api/upload`, {
      method: "POST",
      body: formData
    });

    const result = await res.json();

    arLinkTag.href = result.link;
    arLinkTag.innerText = result.link;
    arLinkTag.style.display = "block";

  } catch (err) {
    alert("Failed to create AR link");
    console.error(err);
  }
}
