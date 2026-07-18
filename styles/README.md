# CSS Files Organization

This folder contains all CSS files organized by page structure.

## Common CSS
- **common.css** - Global styles, variables, header, buttons, forms, tables, etc.
  - Link this in ALL HTML files

## Root Level Pages
Link these CSS files in their corresponding HTML files along with common.css:
- **index.css** → index.html
- **about.css** → about.html
- **contact.css** → contact.html
- **courses.css** → courses.html
- **faculty.css** → faculty.html
- **login.css** → login.html
- **register.css** → register.html

## Admin Pages
Link these CSS files in their corresponding HTML files along with common.css:
- **admin/announcement.css** → admin/anouncement.html
- **admin/courses.css** → admin/courses.html
- **admin/dashboard.css** → admin/dashboard.html
- **admin/lecturers.css** → admin/lecturers.html
- **admin/result.css** → admin/result.html
- **admin/students.css** → admin/students.html
- **admin/users.css** → admin/users.html

## Student Info Pages
Link these CSS files in their corresponding HTML files along with common.css:
- **student-info/dashboard.css** → student info/dashboard.html
- **student-info/profile.css** → student info/profile.html
- **student-info/registration.css** → student info/registration.html
- **student-info/result.css** → student info/result.html

## How to Link CSS in HTML Files

In each HTML file, add both common.css and the page-specific CSS in the <head>:

### For root level pages:
```html
<head>
  <link rel="stylesheet" href="styles/common.css">
  <link rel="stylesheet" href="styles/index.css">  <!-- or about.css, contact.css, etc. -->
</head>
```

### For admin pages:
```html
<head>
  <link rel="stylesheet" href="../styles/common.css">
  <link rel="stylesheet" href="../styles/admin/announcement.css">  <!-- or courses.css, etc. -->
</head>
```

### For student info pages:
```html
<head>
  <link rel="stylesheet" href="../styles/common.css">
  <link rel="stylesheet" href="../styles/student-info/dashboard.css">  <!-- or profile.css, etc. -->
</head>
```
