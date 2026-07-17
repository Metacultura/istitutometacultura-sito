//=========================================//
/*/*            Contact Form               */
//=========================================//
document.addEventListener("DOMContentLoaded", () => {
    const form = document.forms["myForm"];
    if (!form) return;
    const errorMsg = document.getElementById("error-msg");
    const responseDiv = document.getElementById("simple-msg");

    form.addEventListener("submit", async (e) => {
        e.preventDefault(); // prevent form's default submission

        const name = form["name"].value.trim();
        const location = form["location"].value.trim();
        const email = form["email"].value.trim();
        const project = form["project"].value.trim();
        const number = form["number"].value.trim();
        const message = form["message"].value.trim();
        const csrfToken = document.getElementById("csrf_token").value;

        errorMsg.style.opacity = 0;
        errorMsg.innerHTML = "";

        // Validate fields
        if (!name) return showError("*Please enter a Name*");
        if (!location) return showError("*Please enter a Location*");
        if (!email) return showError("*Please enter an Email*");
        if (!project) return showError("*Please enter a Project*");
        if (!number) return showError("*Please enter a Number*");
        if (!message) return showError("*Please enter a Message*");

        try {
            const response = await fetch("/contact", {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded",
                },
                body: new URLSearchParams({
                    name,
                    location,
                    email,
                    project,
                    number,
                    message,
                    _csrf_token: csrfToken,
                }),
            });

            const data = await response.json();

            if (response.ok && data.status === "success") {
                responseDiv.innerHTML = `<div id="success_page">${data.message}</div>`;
                form.reset();
            } else {
                responseDiv.innerHTML = `<div class="error_message">${data.message || "Something went wrong."}</div>`;
            }
        } catch (error) {
            console.error("Fetch error:", error);
            responseDiv.innerHTML = `<div class='error_message'>Something went wrong. Please try again.</div>`;
        }
    });

    function showError(message) {
        errorMsg.innerHTML = `<div class='error_message'>${message}</div>`;
        fadeIn(errorMsg);
    }

    function fadeIn(element) {
        let opacity = 0;
        element.style.opacity = 0;
        const interval = setInterval(() => {
            opacity += 0.2;
            element.style.opacity = opacity;
            if (opacity >= 1) clearInterval(interval);
        }, 60);
    }
});