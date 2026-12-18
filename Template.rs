//! # Template: the Element index card for Worker
//!
//! ## What this is
//!
//! The card `Land/Element/README.md` shows for this Element: the emoji it
//! leads with and the link to its repository, composed with Topcoat's `view!`
//! from the model `Template::Model::Struct`.
//!
//! ## Why it exists
//!
//! The Element owns the shape of its own entry. `Maintain Template` collects
//! this file through `MaintainMacro::Template!`, feeds it the model and writes
//! the index; the Element never edits the index by hand.
//!
//! ## What it refuses
//!
//! - A hand-typed name or link: both come from the model the registry feeds.
//! - A second card: the one exported `Template` function is the entry.
//! - Markdown that Topcoat escapes: the literal pieces are HTML-inert, and the
//!   interpolated values are escaped by Topcoat, which is what a name needs.

use topcoat::{
	context::Cx,
	view::{View, view},
};

use crate::Template::Model::Struct as Model;

/// The emoji this Element's index card leads with.
pub const Emoji:&str = "🍩";

/// Render this Element's index card.
pub fn Template(Model:&Model) -> impl View + use<'_> {
	let cx = Cx::new();

	view! {
		(Emoji) " [**" (Model.Name.clone()) "**](" (Model.URL.clone()) ")"
	}
}
