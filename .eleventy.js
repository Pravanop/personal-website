const site = require("./_data/site.json");
const { DateTime } = require("luxon");

module.exports = function (eleventyConfig) {
  // Keep generated output and working documents out of Eleventy's input graph.
  eleventyConfig.ignores.add("_site/**");
  eleventyConfig.ignores.add("posts_docx/**");

  eleventyConfig.ignores.add(".gallery-preview/**");

  // Input must first pass through Eleventy's url filter to apply pathPrefix once.
  eleventyConfig.addNunjucksFilter("absoluteUrl", value => new URL(value, site.origin).href);

  // Copy assets (images, CSS, etc.)
  // The sketchbook source folders contain print files. Publish only web exports.
  eleventyConfig.addPassthroughCopy("assets/images/*.*");
  eleventyConfig.addPassthroughCopy("assets/css");
  eleventyConfig.addPassthroughCopy("assets/art");
  eleventyConfig.addPassthroughCopy("assets/js");

  if (process.env.PRINT_PREVIEW === "1") {
    eleventyConfig.addPassthroughCopy({
      "_includes/prints.css": "assets/css/prints.css",
      "_includes/prints.js": "assets/js/prints.js",
    });
  }

  // Add a date filter for readable post dates
  eleventyConfig.addNunjucksGlobal("now", new Date());
  eleventyConfig.addNunjucksFilter("date", function (dateObj, format = "MMMM d, yyyy") {
    const date = typeof dateObj === "string"
      ? DateTime.fromISO(dateObj, { zone: "utc" })
      : DateTime.fromJSDate(dateObj, { zone: "utc" });
    if (!date.isValid) throw new Error("Invalid date: " + dateObj);
    return date.toFormat(format);
  });

  // Watch for file changes in the output
  eleventyConfig.setBrowserSyncConfig({
    files: "./_site/**/*",
  });

  // Define the "posts" collection
  eleventyConfig.addCollection("posts", function (collection) {
    return collection.getFilteredByGlob("./posts/*.md");
  });

  // Return the directory structure and site options
  return {
    dir: {
      input: ".",
      includes: "_includes",
      output: "_site",
    },
    pathPrefix: site.pathPrefix,
    templateFormats: ["md", "njk", "html"],
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
};
