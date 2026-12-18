(() => {
  const email = "";
  const copyButton = document.querySelector("#copyContactEmail");
  const copyStatus = document.querySelector("#contactCopyStatus");
  const emailLabel = document.querySelector("#contactEmailLabel");
  const form = document.querySelector("#contactForm");
  const formStatus = document.querySelector("#contactFormStatus");
  const eggButton = document.querySelector("#contactEasterEgg");
  const eggMessage = document.querySelector("#contactEasterMessage");
  const flowerButton = document.querySelector("#contactFlowerTrigger");

  if (email) {
    emailLabel.innerHTML = email + " <span>↗</span>";
    copyStatus.textContent = "READY TO COPY";
  }
  copyButton?.addEventListener("click", async () => {
    if (!email) {
      copyStatus.textContent = "ADD YOUR EMAIL ADDRESS FIRST";
      return;
    }
    try {
      await navigator.clipboard.writeText(email);
      copyStatus.textContent = "EMAIL COPIED ✓";
    } catch {
      copyStatus.textContent = email;
    }
  });

  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!email) {
      formStatus.textContent = "ADD YOUR EMAIL ADDRESS TO ACTIVATE MESSAGE SENDING.";
      return;
    }
    const data = new FormData(form);
    const subject = encodeURIComponent("Portfolio enquiry — " + data.get("name"));
    const body = encodeURIComponent("Name: " + data.get("name") + "\nReply email: " + data.get("email") + "\n\n" + data.get("message"));
    window.location.href = "mailto:" + email + "?subject=" + subject + "&body=" + body;
    formStatus.textContent = "YOUR EMAIL APP IS OPENING…";
  });

  eggButton?.addEventListener("click", () => {
    eggMessage.hidden = !eggMessage.hidden;
    eggButton.textContent = eggMessage.hidden ? "A LITTLE SURPRISE ✳" : "YOU FOUND IT ✳";
  });
  flowerButton?.addEventListener("click", () => {
    document.body.classList.toggle("contact-flower-open");
  });
})();
