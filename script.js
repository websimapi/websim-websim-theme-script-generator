// The HTML context provided by the user, simplified for clarity in the prompt
const websimHtmlContext = `
<!-- LEFT NAVIGATION BAR -->
<nav class="relative w-16 h-full bg-white dark:bg-[#0f0f0f] border-l border-gray-200 dark:border-white/20">
  <!-- Icons inside nav: Notifications, Projects, Likes, Create -->
  <button aria-label="Notifications">...</button>
  <button aria-label="Projects">...</button>
  <button aria-label="Likes">...</button>
  <button aria-label="Create">...</button>
</nav>

<!-- SIDEBAR / PROJECT LIST -->
<div style="width:400px" class="relative h-full">
  <div class="w-full flex-1 ... dark:bg-background flex-col">
    <div class="... flex-1 flex flex-col bg-white dark:bg-neutral-900">
      
      <!-- Search Bar -->
      <input type="text" placeholder="Search projects" class="... dark:bg-neutral-800 ...">
      
      <!-- Tabs (All, Liked, Posted) -->
      <div role="tablist" class="... bg-gray-100 dark:bg-neutral-800">
        <button role="tab" data-state="active">All</button>
        <button role="tab" data-state="inactive">Liked</button>
        <button role="tab" data-state="inactive">Posted</button>
      </div>
      
      <!-- Project List Container -->
      <div class="absolute inset-0 overflow-y-auto ...">
        
        <!-- Date Header -->
        <div class="text-sm font-bold ... text-gray-700 dark:text-neutral-300 ... dark:bg-neutral-900/80 bg-white/80">Today</div>
        
        <!-- Project Item Link -->
        <a class="relative flex ... rounded ... bg-gray-50 hover:bg-gray-100 dark:bg-neutral-800 dark:hover:bg-neutral-700 ...">
          <div class="w-32 h-24 ...">
            <img class="block object-cover ..." src="...">
          </div>
          <div class="flex-1 flex flex-col ...">
            <h1 class="text-md font-semibold">Project Title</h1>
            <div class="text-xs text-gray-600 dark:text-gray-400">
              <!-- Stats Icons (likes, views) -->
            </div>
          </div>
        </a>
        <!-- ... more project items ... -->
      </div>
    </div>
  </div>
</div>
`;

document.addEventListener('DOMContentLoaded', () => {
    const promptInput = document.getElementById('prompt-input');
    const generateBtn = document.getElementById('generate-btn');
    const outputCode = document.getElementById('output-code');
    const contextDisplay = document.getElementById('context-display');
    const copyBtn = document.getElementById('copy-btn');
    const loader = document.getElementById('loader');
    const btnText = document.getElementById('btn-text');
    const generateIcon = document.getElementById('icon-generate');

    // Display the context and highlight it
    contextDisplay.textContent = websimHtmlContext.trim();
    hljs.highlightElement(contextDisplay);

    generateBtn.addEventListener('click', async () => {
        const userPrompt = promptInput.value;
        if (!userPrompt.trim()) {
            alert('Please describe the theme you want to create.');
            return;
        }

        setLoading(true);
        outputCode.textContent = 'Analyzing your request...';
        hljs.highlightElement(outputCode);

        try {
            // Step 1: Analyze if an image is needed
            const analysisSystemPrompt = `Analyze the user's request for theming websim.com. Determine if the request requires a custom generated image.

Respond with a JSON object following this schema, and nothing else:
{
  "requires_image": boolean,
  "image_prompt": string | null
}

Example:
User Request: "Use a picture of a forest as the background for the whole page."
Response:
{
  "requires_image": true,
  "image_prompt": "Enchanted forest background, cinematic lighting, wide angle, photorealistic"
}`;

            const analysisCompletion = await websim.chat.completions.create({
                messages: [
                    { role: 'system', content: analysisSystemPrompt },
                    { role: 'user', content: userPrompt }
                ],
                json: true,
            });

            const analysisResult = JSON.parse(analysisCompletion.content);
            let imageUrl = null;

            // Step 2: Generate image if needed
            if (analysisResult.requires_image && analysisResult.image_prompt) {
                outputCode.textContent = 'Generating required image...';
                hljs.highlightElement(outputCode);

                const imageResult = await websim.imageGen({ prompt: analysisResult.image_prompt });
                imageUrl = imageResult.url;

                if (!imageUrl) {
                    throw new Error("Image generation failed.");
                }
            }

            // Step 3: Generate the script
            outputCode.textContent = 'Generating your script...';
            hljs.highlightElement(outputCode);

            const scriptGenSystemPrompt = getScriptGenSystemPrompt(imageUrl);

            const scriptCompletion = await websim.chat.completions.create({
                messages: [
                    { role: 'system', content: scriptGenSystemPrompt },
                    { role: 'user', content: userPrompt }
                ],
            });

            const generatedScript = scriptCompletion.content;
            outputCode.textContent = generatedScript;
            hljs.highlightElement(outputCode);

        } catch (error) {
            console.error('Error generating script:', error);
            outputCode.textContent = 'An error occurred while generating the script. Please check the console for details and try again.';
            hljs.highlightElement(outputCode);
        } finally {
            // Hide loading state
            setLoading(false);
        }
    });

    copyBtn.addEventListener('click', () => {
        // Create a temporary textarea to preserve formatting
        const textArea = document.createElement('textarea');
        textArea.value = outputCode.textContent;
        document.body.appendChild(textArea);
        textArea.select();
        try {
            document.execCommand('copy');
            copyBtn.textContent = 'Copied!';
             setTimeout(() => {
                copyBtn.textContent = 'Copy';
            }, 2000);
        } catch (err) {
            console.error('Failed to copy text: ', err);
            alert('Failed to copy script.');
        }
        document.body.removeChild(textArea);
    });
    
    function setLoading(isLoading) {
        if (isLoading) {
            generateBtn.disabled = true;
            generateBtn.classList.add('opacity-70', 'cursor-not-allowed');
            loader.classList.remove('hidden');
            loader.classList.add('active');
            btnText.classList.add('hidden');
            generateIcon.classList.add('hidden');
        } else {
            generateBtn.disabled = false;
            generateBtn.classList.remove('opacity-70', 'cursor-not-allowed');
            loader.classList.add('hidden');
            loader.classList.remove('active');
            btnText.classList.remove('hidden');
            generateIcon.classList.remove('hidden');
        }
    }

    function getScriptGenSystemPrompt(imageUrl = null) {
        let resourcesSection = '';
        if (imageUrl) {
            resourcesSection = `
**RESOURCES:**
The user's request requires a custom image. You MUST use the following generated image URL for any background images or image elements requested: ${imageUrl}
Do not use placeholder URLs; use the exact URL provided.
`;
        }

        return `
You are an expert Tampermonkey script developer. Your task is to generate a complete user script that modifies the websim.com website based on the user's request.

**CONTEXT:**
Here is a simplified HTML structure of key areas of the websim.com page. Use this to create accurate CSS selectors and JavaScript logic. Note that websim uses TailwindCSS, so many styles are applied via utility classes. The site also has a dark mode, typically triggered by a 'dark' class on a parent element. Your script should respect both light and dark modes if possible by using CSS variables or targeting dark mode selectors like \`.dark .selector\`.

${websimHtmlContext}
${resourcesSection}
**INSTRUCTIONS:**
1.  Generate a **complete** and **immediately usable** Tampermonkey script.
2.  **MUST** include the \`// ==UserScript==\` header. Fill in the \`@name\`, \`@namespace\`, \`@version\`, \`@description\`, \`@author\`, and \`@match\` fields. Use \`@match https://websim.com/*\`. The name and description should be derived from the user's prompt.
3.  For styling changes, the primary method should be to inject a \`<style>\` tag into the document's \`<head>\`. This is clean and effective.
4.  Write CSS that is specific enough to override existing styles but not so fragile that it breaks easily. Using attributes like \`[aria-label]\` or structural classes is a good strategy.
5.  Wrap all your main JavaScript logic in an IIFE: \`(function() { 'use strict'; ... })();\` to avoid polluting the global scope.
6.  The user's request is below. Analyze it and generate the script that best achieves their goal.
7.  If an image URL was provided in the RESOURCES section, you must use it.
8.  Respond **only** with the raw code for the script. Do not include any explanatory text, greetings, or markdown fences like \`\`\`javascript ... \`\`\` around your code. Just the plain text of the .user.js file.
`;
    }
});